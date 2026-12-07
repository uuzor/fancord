//! FanStore
//!
//! Physical merch orders and CIS-2 collectible drops for a Concordium fan
//! network.
//!
//! Physical goods stay off-chain. The contract records the order reference and
//! the amount paid; shipping, inventory, returns, and tax are handled by the
//! club's fulfilment system. Collectibles are minted as CIS-2 NFTs.
//!
//! All sale money is held in escrow until `settleDrop`, which is callable after
//! the drop's sale window closes. If the club cancels before the window closes,
//! buyers can refund their orders or collectibles.

#![no_std]

use concordium_cis2::*;
use concordium_std::*;

pub const TOKEN_METADATA_BASE_URL: &str = "https://some.example/collectible/";

pub const SUPPORTS_STANDARDS: [StandardIdentifier<'static>; 2] =
    [CIS0_STANDARD_IDENTIFIER, CIS2_STANDARD_IDENTIFIER];

pub type DropId = u64;
pub type OrderId = u64;
pub type ProfileId = u64;
pub type CollectibleId = TokenIdU32;
pub type CollectibleAmount = TokenAmountU8;

// ---------------------------------------------------------------------------
// Errors and enums
// ---------------------------------------------------------------------------

#[derive(Serialize, Debug, PartialEq, Eq, Reject, SchemaType)]
pub enum CustomContractError {
    #[from(ParseError)]
    ParseParams,
    LogFull,
    LogMalformed,
    InvokeContractError,
    OnlyAccount,
    NotAdmin,
    NotAuthorized,
    NotProfileOwner,
    ProfileNotVerified,
    FanNotVerified,
    SubscriptionRequired,
    DropNotFound,
    DropNotActive,
    DropAlreadySettled,
    DropNotCancelled,
    DropNotEnded,
    WrongDropKind,
    SaleNotOpen,
    SaleClosed,
    SoldOut,
    InvalidQuantity,
    PerFanLimitExceeded,
    InvalidPayment,
    InvalidTimeWindow,
    InvalidCapacity,
    InvalidDiscount,
    OrderNotFound,
    OrderNotRefundable,
    CollectibleNotFound,
    CollectibleNotRefundable,
    CollectibleNotTransferable,
    CollectibleNotValid,
    TokenIdAlreadyExists,
    TransferError,
}

pub type ContractError = Cis2Error<CustomContractError>;
pub type ContractResult<T> = Result<T, ContractError>;

impl From<LogError> for CustomContractError {
    fn from(le: LogError) -> Self {
        match le {
            LogError::Full => Self::LogFull,
            LogError::Malformed => Self::LogMalformed,
        }
    }
}

impl<T> From<CallContractError<T>> for CustomContractError {
    fn from(_: CallContractError<T>) -> Self {
        Self::InvokeContractError
    }
}

impl From<TransferError> for CustomContractError {
    fn from(_: TransferError) -> Self {
        Self::TransferError
    }
}

impl From<CustomContractError> for ContractError {
    fn from(error: CustomContractError) -> Self {
        Cis2Error::Custom(error)
    }
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub enum DropKind {
    Physical,
    Collectible,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub enum DropStatus {
    Active,
    Cancelled,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub enum OrderStatus {
    Paid,
    Refunded,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub enum CollectibleStatus {
    Valid,
    Refunded,
}

// ---------------------------------------------------------------------------
// State values
// ---------------------------------------------------------------------------

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct Drop {
    pub profile_id: ProfileId,
    pub name: String,
    pub metadata_url: String,
    pub kind: DropKind,
    pub price: Amount,
    pub capacity: u32,
    pub sold: u32,
    pub refunded: u32,
    pub escrow: Amount,
    pub sale_start: Timestamp,
    pub sale_end: Timestamp,
    pub requires_verification: bool,
    pub min_tier: u16,
    pub max_per_fan: u16,
    pub transferable: bool,
    pub status: DropStatus,
    pub settled: bool,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct Order {
    pub drop_id: DropId,
    pub fan: AccountAddress,
    pub quantity: u16,
    pub paid: Amount,
    pub reference: String,
    pub status: OrderStatus,
    pub created_at: Timestamp,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct Collectible {
    pub drop_id: DropId,
    pub owner: Address,
    pub paid_price: Amount,
    pub status: CollectibleStatus,
}

#[derive(Serial, DeserialWithState, Deletable)]
#[concordium(state_parameter = "S")]
pub struct AddressState<S = StateApi> {
    pub owned_tokens: StateSet<CollectibleId, S>,
    pub operators: StateSet<Address, S>,
}

impl AddressState {
    fn empty(state_builder: &mut StateBuilder) -> Self {
        AddressState {
            owned_tokens: state_builder.new_set(),
            operators: state_builder.new_set(),
        }
    }
}

#[derive(Serial, DeserialWithState)]
#[concordium(state_parameter = "S")]
pub struct State<S = StateApi> {
    pub registry: ContractAddress,
    pub membership: ContractAddress,
    pub admin: AccountAddress,
    pub platform_fee_bps: u16,
    pub platform_fees: Amount,
    pub next_drop_id: DropId,
    pub next_order_id: OrderId,
    pub next_collectible_id: u32,
    pub drops: StateMap<DropId, Drop, S>,
    pub orders: StateMap<OrderId, Order, S>,
    pub collectibles: StateMap<CollectibleId, Collectible, S>,
    pub tier_discounts: StateMap<(DropId, u16), u16, S>,
    pub fan_drop_count: StateMap<(AccountAddress, DropId), u32, S>,
    pub address_state: StateMap<Address, AddressState<S>, S>,
    pub all_tokens: StateSet<CollectibleId, S>,
}

impl State {
    fn empty(
        registry: ContractAddress,
        membership: ContractAddress,
        admin: AccountAddress,
        platform_fee_bps: u16,
        state_builder: &mut StateBuilder,
    ) -> Self {
        State {
            registry,
            membership,
            admin,
            platform_fee_bps,
            platform_fees: Amount::zero(),
            next_drop_id: 0,
            next_order_id: 0,
            next_collectible_id: 0,
            drops: state_builder.new_map(),
            orders: state_builder.new_map(),
            collectibles: state_builder.new_map(),
            tier_discounts: state_builder.new_map(),
            fan_drop_count: state_builder.new_map(),
            address_state: state_builder.new_map(),
            all_tokens: state_builder.new_set(),
        }
    }

    fn mint_collectible(
        &mut self,
        token: CollectibleId,
        owner: &Address,
        state_builder: &mut StateBuilder,
    ) -> ContractResult<()> {
        ensure!(
            self.all_tokens.insert(token),
            CustomContractError::TokenIdAlreadyExists.into()
        );
        let mut owner_state = self
            .address_state
            .entry(*owner)
            .or_insert_with(|| AddressState::empty(state_builder));
        owner_state.owned_tokens.insert(token);
        Ok(())
    }

    fn contains_collectible(&self, token_id: &CollectibleId) -> bool {
        self.all_tokens.contains(token_id)
    }

    fn balance(
        &self,
        token_id: &CollectibleId,
        address: &Address,
    ) -> ContractResult<CollectibleAmount> {
        ensure!(
            self.contains_collectible(token_id),
            ContractError::InvalidTokenId
        );
        let balance = self
            .address_state
            .get(address)
            .map(|address_state| u8::from(address_state.owned_tokens.contains(token_id)))
            .unwrap_or(0);
        Ok(balance.into())
    }

    fn is_operator(&self, address: &Address, owner: &Address) -> bool {
        self.address_state
            .get(owner)
            .map(|address_state| address_state.operators.contains(address))
            .unwrap_or(false)
    }

    fn transfer_collectible(
        &mut self,
        token_id: &CollectibleId,
        amount: CollectibleAmount,
        from: &Address,
        to: &Address,
        state_builder: &mut StateBuilder,
    ) -> ContractResult<()> {
        ensure!(
            self.contains_collectible(token_id),
            ContractError::InvalidTokenId
        );
        if amount == 0.into() {
            return Ok(());
        }
        ensure_eq!(amount, 1.into(), ContractError::InsufficientFunds);

        {
            let mut from_state = self
                .address_state
                .get_mut(from)
                .ok_or(ContractError::InsufficientFunds)?;
            ensure!(
                from_state.owned_tokens.remove(token_id),
                ContractError::InsufficientFunds
            );
        }

        let mut to_state = self
            .address_state
            .entry(*to)
            .or_insert_with(|| AddressState::empty(state_builder));
        to_state.owned_tokens.insert(*token_id);
        if let Some(mut collectible) = self.collectibles.get_mut(token_id) {
            collectible.owner = *to;
        }
        Ok(())
    }

    fn burn_collectible(
        &mut self,
        token_id: &CollectibleId,
        owner: &Address,
    ) -> ContractResult<()> {
        let mut owner_state = self
            .address_state
            .get_mut(owner)
            .ok_or(ContractError::InsufficientFunds)?;
        ensure!(
            owner_state.owned_tokens.remove(token_id),
            ContractError::InsufficientFunds
        );
        Ok(())
    }

    fn add_operator(
        &mut self,
        owner: &Address,
        operator: &Address,
        state_builder: &mut StateBuilder,
    ) {
        let mut owner_state = self
            .address_state
            .entry(*owner)
            .or_insert_with(|| AddressState::empty(state_builder));
        owner_state.operators.insert(*operator);
    }

    fn remove_operator(&mut self, owner: &Address, operator: &Address) {
        self.address_state
            .entry(*owner)
            .and_modify(|address_state| {
                address_state.operators.remove(operator);
            });
    }

    fn have_implementors(&self, _std_id: &StandardIdentifierOwned) -> SupportResult {
        SupportResult::NoSupport
    }
}

// ---------------------------------------------------------------------------
// Parameters and events
// ---------------------------------------------------------------------------

#[derive(Serialize, SchemaType)]
pub struct InitParams {
    pub registry: ContractAddress,
    pub membership: ContractAddress,
    pub admin: Option<AccountAddress>,
    pub platform_fee_bps: u16,
}

#[derive(Serialize, SchemaType)]
pub struct CreateDropParams {
    pub profile_id: ProfileId,
    pub name: String,
    pub metadata_url: String,
    pub kind: DropKind,
    pub price: Amount,
    pub capacity: u32,
    pub sale_start: Timestamp,
    pub sale_end: Timestamp,
    pub requires_verification: bool,
    pub min_tier: u16,
    pub max_per_fan: u16,
    pub transferable: bool,
}

#[derive(Serialize, SchemaType)]
pub struct SetTierDiscountParams {
    pub drop_id: DropId,
    pub tier: u16,
    pub discount_bps: u16,
}

#[derive(Serialize, SchemaType)]
pub struct BuyPhysicalParams {
    pub drop_id: DropId,
    pub quantity: u16,
    pub order_reference: String,
}

#[derive(Serialize, SchemaType)]
pub struct BuyCollectibleParams {
    pub drop_id: DropId,
    pub quantity: u16,
}

#[derive(Serialize, SchemaType)]
pub struct GetFanDropCountParams {
    pub fan: AccountAddress,
    pub drop_id: DropId,
}

#[derive(Serialize, SchemaType)]
pub struct GetTierDiscountParams {
    pub drop_id: DropId,
    pub tier: u16,
}

#[derive(Serialize, SchemaType)]
pub struct MembershipGetSubscriptionParams {
    pub fan: AccountAddress,
    pub profile_id: ProfileId,
}

#[derive(Deserial)]
pub struct MembershipSubscription {
    pub tier: u16,
    pub started_at: Timestamp,
    pub expires_at: Timestamp,
    pub auto_renew: bool,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq)]
pub enum StoreEvent {
    DropCreated {
        drop_id: DropId,
        profile_id: ProfileId,
        kind: DropKind,
        price: Amount,
        capacity: u32,
        sale_start: Timestamp,
        sale_end: Timestamp,
    },
    TierDiscountSet {
        drop_id: DropId,
        tier: u16,
        discount_bps: u16,
    },
    OrderPlaced {
        order_id: OrderId,
        drop_id: DropId,
        fan: AccountAddress,
        quantity: u16,
        paid: Amount,
        reference: String,
    },
    CollectibleMinted {
        token_id: CollectibleId,
        drop_id: DropId,
        fan: AccountAddress,
        paid: Amount,
        discount_bps: u16,
    },
    DropCancelled {
        drop_id: DropId,
    },
    OrderRefunded {
        order_id: OrderId,
        drop_id: DropId,
        fan: AccountAddress,
        amount: Amount,
    },
    CollectibleRefunded {
        token_id: CollectibleId,
        drop_id: DropId,
        fan: AccountAddress,
        amount: Amount,
    },
    DropSettled {
        drop_id: DropId,
        owner: AccountAddress,
        payout: Amount,
        platform_fee: Amount,
    },
    FeesWithdrawn {
        admin: AccountAddress,
        amount: Amount,
    },
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn sender_account(ctx: &impl HasReceiveContext) -> ContractResult<AccountAddress> {
    match ctx.sender() {
        Address::Account(account) => Ok(account),
        Address::Contract(_) => Err(CustomContractError::OnlyAccount.into()),
    }
}

fn registry_is_verified_fan(
    host: &mut Host<State>,
    registry: ContractAddress,
    fan: AccountAddress,
) -> Result<bool, CustomContractError> {
    let (_, response) = host.invoke_contract(
        &registry,
        &fan,
        EntrypointName::new_unchecked("isVerifiedFan"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(CustomContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn registry_is_verified_profile(
    host: &mut Host<State>,
    registry: ContractAddress,
    profile_id: ProfileId,
) -> Result<bool, CustomContractError> {
    let (_, response) = host.invoke_contract(
        &registry,
        &profile_id,
        EntrypointName::new_unchecked("isVerifiedProfile"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(CustomContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn registry_profile_owner(
    host: &mut Host<State>,
    registry: ContractAddress,
    profile_id: ProfileId,
) -> Result<Option<AccountAddress>, CustomContractError> {
    let (_, response) = host.invoke_contract(
        &registry,
        &profile_id,
        EntrypointName::new_unchecked("getProfileOwner"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(CustomContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn membership_subscription(
    host: &mut Host<State>,
    membership: ContractAddress,
    fan: AccountAddress,
    profile_id: ProfileId,
) -> Result<Option<MembershipSubscription>, CustomContractError> {
    let params = MembershipGetSubscriptionParams { fan, profile_id };
    let (_, response) = host.invoke_contract(
        &membership,
        &params,
        EntrypointName::new_unchecked("getSubscription"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(CustomContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn build_collectible_metadata_url(
    host: &Host<State>,
    token_id: CollectibleId,
) -> ContractResult<String> {
    let collectible = host
        .state()
        .collectibles
        .get(&token_id)
        .ok_or(CustomContractError::CollectibleNotFound)?;
    let drop = host
        .state()
        .drops
        .get(&collectible.drop_id)
        .ok_or(CustomContractError::DropNotFound)?;
    let base = if drop.metadata_url.is_empty() {
        TOKEN_METADATA_BASE_URL.to_string()
    } else {
        drop.metadata_url.clone()
    };
    Ok(format!("{}/{}", base.trim_end_matches('/'), token_id))
}

struct PurchaseQuote {
    drop_id: DropId,
    unit_price: Amount,
    total: Amount,
    already: u32,
    discount_bps: u16,
}

fn quote_purchase(
    host: &mut Host<State>,
    fan: AccountAddress,
    drop_id: DropId,
    quantity: u16,
    amount: Amount,
    now: Timestamp,
    expected_kind: DropKind,
) -> ContractResult<PurchaseQuote> {
    ensure!(quantity > 0, CustomContractError::InvalidQuantity.into());
    let drop = host
        .state()
        .drops
        .get(&drop_id)
        .ok_or(CustomContractError::DropNotFound)?
        .clone();
    ensure!(
        drop.kind == expected_kind,
        CustomContractError::WrongDropKind.into()
    );
    ensure!(
        drop.status == DropStatus::Active,
        CustomContractError::DropNotActive.into()
    );
    ensure!(
        !drop.settled,
        CustomContractError::DropAlreadySettled.into()
    );
    ensure!(
        now >= drop.sale_start,
        CustomContractError::SaleNotOpen.into()
    );
    ensure!(now <= drop.sale_end, CustomContractError::SaleClosed.into());
    let new_sold = drop
        .sold
        .checked_add(quantity as u32)
        .ok_or(CustomContractError::SoldOut)?;
    ensure!(
        new_sold <= drop.capacity,
        CustomContractError::SoldOut.into()
    );
    ensure!(
        quantity <= drop.max_per_fan,
        CustomContractError::PerFanLimitExceeded.into()
    );
    let already = host
        .state()
        .fan_drop_count
        .get(&(fan, drop_id))
        .map(|count| *count)
        .unwrap_or(0);
    ensure!(
        already + quantity as u32 <= drop.max_per_fan as u32,
        CustomContractError::PerFanLimitExceeded.into()
    );

    let (registry, membership) = {
        let state = host.state();
        (state.registry, state.membership)
    };
    ensure!(
        registry_is_verified_profile(host, registry, drop.profile_id)?,
        CustomContractError::ProfileNotVerified.into()
    );
    if drop.requires_verification {
        ensure!(
            registry_is_verified_fan(host, registry, fan)?,
            CustomContractError::FanNotVerified.into()
        );
    }

    let subscription = membership_subscription(host, membership, fan, drop.profile_id)?;
    let tier = match subscription {
        Some(subscription) if subscription.expires_at > now => subscription.tier,
        _ => 0,
    };
    if drop.min_tier > 0 {
        ensure!(
            tier >= drop.min_tier,
            CustomContractError::SubscriptionRequired.into()
        );
    }
    let discount_bps = if tier > 0 {
        host.state()
            .tier_discounts
            .get(&(drop_id, tier))
            .map(|discount| *discount)
            .unwrap_or(0)
    } else {
        0
    };
    let unit_micro =
        (drop.price.micro_ccd() as u128 * (10_000 - discount_bps as u128) / 10_000) as u64;
    let total_micro = unit_micro
        .checked_mul(quantity as u64)
        .ok_or(CustomContractError::InvalidPayment)?;
    ensure!(
        amount.micro_ccd() == total_micro,
        CustomContractError::InvalidPayment.into()
    );

    Ok(PurchaseQuote {
        drop_id,
        unit_price: Amount::from_micro_ccd(unit_micro),
        total: Amount::from_micro_ccd(total_micro),
        already,
        discount_bps,
    })
}

fn record_sale(
    host: &mut Host<State>,
    fan: AccountAddress,
    quote: &PurchaseQuote,
    quantity: u16,
) -> ContractResult<()> {
    {
        let mut drop = host
            .state_mut()
            .drops
            .get_mut(&quote.drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        drop.sold += quantity as u32;
        drop.escrow = Amount::from_micro_ccd(drop.escrow.micro_ccd() + quote.total.micro_ccd());
    }
    let _ = host
        .state_mut()
        .fan_drop_count
        .insert((fan, quote.drop_id), quote.already + quantity as u32);
    Ok(())
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

#[init(contract = "FanStore", parameter = "InitParams", event = "StoreEvent")]
fn init(ctx: &InitContext, state_builder: &mut StateBuilder) -> InitResult<State> {
    let params: InitParams = ctx.parameter_cursor().get()?;
    ensure!(params.platform_fee_bps <= 1_000);
    let admin = params.admin.unwrap_or_else(|| ctx.init_origin());
    Ok(State::empty(
        params.registry,
        params.membership,
        admin,
        params.platform_fee_bps,
        state_builder,
    ))
}

// ---------------------------------------------------------------------------
// Drop management
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanStore",
    name = "createDrop",
    parameter = "CreateDropParams",
    error = "ContractError",
    return_value = "DropId",
    mutable,
    enable_logger
)]
fn create_drop(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<DropId> {
    let sender = sender_account(ctx)?;
    let params: CreateDropParams = ctx.parameter_cursor().get()?;
    ensure!(
        params.capacity > 0,
        CustomContractError::InvalidCapacity.into()
    );
    ensure!(
        params.max_per_fan > 0,
        CustomContractError::InvalidQuantity.into()
    );
    ensure!(
        params.sale_start < params.sale_end,
        CustomContractError::InvalidTimeWindow.into()
    );

    let registry = host.state().registry;
    ensure!(
        registry_is_verified_profile(host, registry, params.profile_id)?,
        CustomContractError::ProfileNotVerified.into()
    );
    let owner = registry_profile_owner(host, registry, params.profile_id)?
        .ok_or(CustomContractError::ProfileNotVerified)?;
    ensure!(sender == owner, CustomContractError::NotProfileOwner.into());

    let drop_id = host.state().next_drop_id;
    host.state_mut().next_drop_id += 1;
    let _ = host.state_mut().drops.insert(
        drop_id,
        Drop {
            profile_id: params.profile_id,
            name: params.name,
            metadata_url: params.metadata_url,
            kind: params.kind.clone(),
            price: params.price,
            capacity: params.capacity,
            sold: 0,
            refunded: 0,
            escrow: Amount::zero(),
            sale_start: params.sale_start,
            sale_end: params.sale_end,
            requires_verification: params.requires_verification,
            min_tier: params.min_tier,
            max_per_fan: params.max_per_fan,
            transferable: params.transferable,
            status: DropStatus::Active,
            settled: false,
        },
    );
    logger.log(&StoreEvent::DropCreated {
        drop_id,
        profile_id: params.profile_id,
        kind: params.kind,
        price: params.price,
        capacity: params.capacity,
        sale_start: params.sale_start,
        sale_end: params.sale_end,
    })?;
    Ok(drop_id)
}

#[receive(
    contract = "FanStore",
    name = "setTierDiscount",
    parameter = "SetTierDiscountParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn set_tier_discount(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let params: SetTierDiscountParams = ctx.parameter_cursor().get()?;
    ensure!(
        params.discount_bps <= 10_000,
        CustomContractError::InvalidDiscount.into()
    );
    let profile_id = host
        .state()
        .drops
        .get(&params.drop_id)
        .ok_or(CustomContractError::DropNotFound)?
        .profile_id;
    let registry = host.state().registry;
    ensure!(
        registry_is_verified_profile(host, registry, profile_id)?,
        CustomContractError::ProfileNotVerified.into()
    );
    let owner = registry_profile_owner(host, registry, profile_id)?
        .ok_or(CustomContractError::ProfileNotVerified)?;
    ensure!(sender == owner, CustomContractError::NotProfileOwner.into());
    let _ = host
        .state_mut()
        .tier_discounts
        .insert((params.drop_id, params.tier), params.discount_bps);
    logger.log(&StoreEvent::TierDiscountSet {
        drop_id: params.drop_id,
        tier: params.tier,
        discount_bps: params.discount_bps,
    })?;
    Ok(())
}

#[receive(
    contract = "FanStore",
    name = "cancelDrop",
    parameter = "DropId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn cancel_drop(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let drop_id: DropId = ctx.parameter_cursor().get()?;
    let (status, settled, sale_end, profile_id) = {
        let drop = host
            .state()
            .drops
            .get(&drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        (
            drop.status.clone(),
            drop.settled,
            drop.sale_end,
            drop.profile_id,
        )
    };
    let registry = host.state().registry;
    let owner = registry_profile_owner(host, registry, profile_id)?
        .ok_or(CustomContractError::ProfileNotVerified)?;
    let admin = host.state().admin;
    ensure!(
        sender == owner || sender == admin,
        CustomContractError::NotAuthorized.into()
    );
    ensure!(
        status == DropStatus::Active,
        CustomContractError::DropNotActive.into()
    );
    ensure!(!settled, CustomContractError::DropAlreadySettled.into());
    ensure!(
        ctx.metadata().slot_time() < sale_end,
        CustomContractError::SaleClosed.into()
    );
    {
        let mut drop = host
            .state_mut()
            .drops
            .get_mut(&drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        drop.status = DropStatus::Cancelled;
    }
    logger.log(&StoreEvent::DropCancelled { drop_id })?;
    Ok(())
}

#[receive(
    contract = "FanStore",
    name = "settleDrop",
    parameter = "DropId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn settle_drop(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let drop_id: DropId = ctx.parameter_cursor().get()?;
    let (status, settled, sale_end, profile_id, escrow) = {
        let drop = host
            .state()
            .drops
            .get(&drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        (
            drop.status.clone(),
            drop.settled,
            drop.sale_end,
            drop.profile_id,
            drop.escrow,
        )
    };
    let registry = host.state().registry;
    let owner = registry_profile_owner(host, registry, profile_id)?
        .ok_or(CustomContractError::ProfileNotVerified)?;
    let admin = host.state().admin;
    ensure!(
        sender == owner || sender == admin,
        CustomContractError::NotAuthorized.into()
    );
    ensure!(
        status == DropStatus::Active,
        CustomContractError::DropNotActive.into()
    );
    ensure!(!settled, CustomContractError::DropAlreadySettled.into());
    ensure!(
        ctx.metadata().slot_time() >= sale_end,
        CustomContractError::DropNotEnded.into()
    );

    let platform_fee_bps = host.state().platform_fee_bps as u128;
    let fee_micro = (escrow.micro_ccd() as u128 * platform_fee_bps / 10_000) as u64;
    let payout = Amount::from_micro_ccd(escrow.micro_ccd() - fee_micro);
    if payout.micro_ccd() > 0 {
        host.invoke_transfer(&owner, payout)?;
    }
    {
        let state = host.state_mut();
        let new_fees = state.platform_fees.micro_ccd() + fee_micro;
        state.platform_fees = Amount::from_micro_ccd(new_fees);
        let mut drop = state
            .drops
            .get_mut(&drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        drop.escrow = Amount::zero();
        drop.settled = true;
    }
    logger.log(&StoreEvent::DropSettled {
        drop_id,
        owner,
        payout,
        platform_fee: Amount::from_micro_ccd(fee_micro),
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Purchases
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanStore",
    name = "buyPhysical",
    parameter = "BuyPhysicalParams",
    error = "ContractError",
    payable,
    mutable,
    enable_logger
)]
fn buy_physical(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    amount: Amount,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let fan = sender_account(ctx)?;
    let params: BuyPhysicalParams = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    let quote = quote_purchase(
        host,
        fan,
        params.drop_id,
        params.quantity,
        amount,
        now,
        DropKind::Physical,
    )?;
    let order_id = host.state().next_order_id;
    host.state_mut().next_order_id += 1;
    let _ = host.state_mut().orders.insert(
        order_id,
        Order {
            drop_id: params.drop_id,
            fan,
            quantity: params.quantity,
            paid: quote.total,
            reference: params.order_reference.clone(),
            status: OrderStatus::Paid,
            created_at: now,
        },
    );
    record_sale(host, fan, &quote, params.quantity)?;
    logger.log(&StoreEvent::OrderPlaced {
        order_id,
        drop_id: params.drop_id,
        fan,
        quantity: params.quantity,
        paid: quote.total,
        reference: params.order_reference,
    })?;
    Ok(())
}

#[receive(
    contract = "FanStore",
    name = "buyCollectible",
    parameter = "BuyCollectibleParams",
    error = "ContractError",
    payable,
    mutable,
    enable_logger
)]
fn buy_collectible(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    amount: Amount,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let fan = sender_account(ctx)?;
    let params: BuyCollectibleParams = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    let quote = quote_purchase(
        host,
        fan,
        params.drop_id,
        params.quantity,
        amount,
        now,
        DropKind::Collectible,
    )?;

    for _ in 0..params.quantity {
        let token_id = {
            let (state, builder) = host.state_and_builder();
            let token_id = CollectibleId::from(state.next_collectible_id);
            state.next_collectible_id += 1;
            let _ = state.collectibles.insert(
                token_id,
                Collectible {
                    drop_id: params.drop_id,
                    owner: Address::Account(fan),
                    paid_price: quote.unit_price,
                    status: CollectibleStatus::Valid,
                },
            );
            state.mint_collectible(token_id, &Address::Account(fan), builder)?;
            token_id
        };
        logger.log(&Cis2Event::<CollectibleId, CollectibleAmount>::Mint(
            MintEvent {
                token_id,
                amount: 1.into(),
                owner: Address::Account(fan),
            },
        ))?;
        logger.log(
            &Cis2Event::<CollectibleId, CollectibleAmount>::TokenMetadata(TokenMetadataEvent {
                token_id,
                metadata_url: MetadataUrl {
                    url: build_collectible_metadata_url(host, token_id)?,
                    hash: None,
                },
            }),
        )?;
        logger.log(&StoreEvent::CollectibleMinted {
            token_id,
            drop_id: params.drop_id,
            fan,
            paid: quote.unit_price,
            discount_bps: quote.discount_bps,
        })?;
    }
    record_sale(host, fan, &quote, params.quantity)?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanStore",
    name = "refundOrder",
    parameter = "OrderId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn refund_order(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let order_id: OrderId = ctx.parameter_cursor().get()?;
    let order = host
        .state()
        .orders
        .get(&order_id)
        .ok_or(CustomContractError::OrderNotFound)?
        .clone();
    ensure!(
        order.fan == sender,
        CustomContractError::NotAuthorized.into()
    );
    ensure!(
        order.status == OrderStatus::Paid,
        CustomContractError::OrderNotRefundable.into()
    );
    let drop = host
        .state()
        .drops
        .get(&order.drop_id)
        .ok_or(CustomContractError::DropNotFound)?
        .clone();
    ensure!(
        drop.status == DropStatus::Cancelled,
        CustomContractError::DropNotCancelled.into()
    );
    ensure!(
        !drop.settled,
        CustomContractError::DropAlreadySettled.into()
    );
    {
        let state = host.state_mut();
        let mut stored_order = state
            .orders
            .get_mut(&order_id)
            .ok_or(CustomContractError::OrderNotFound)?;
        stored_order.status = OrderStatus::Refunded;
    }
    {
        let state = host.state_mut();
        let mut stored_drop = state
            .drops
            .get_mut(&order.drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        stored_drop.refunded += order.quantity as u32;
        stored_drop.escrow = Amount::from_micro_ccd(
            stored_drop
                .escrow
                .micro_ccd()
                .checked_sub(order.paid.micro_ccd())
                .ok_or(CustomContractError::OrderNotRefundable)?,
        );
    }
    if order.paid.micro_ccd() > 0 {
        host.invoke_transfer(&sender, order.paid)?;
    }
    logger.log(&StoreEvent::OrderRefunded {
        order_id,
        drop_id: order.drop_id,
        fan: sender,
        amount: order.paid,
    })?;
    Ok(())
}

#[receive(
    contract = "FanStore",
    name = "refundCollectible",
    parameter = "CollectibleId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn refund_collectible(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let token_id: CollectibleId = ctx.parameter_cursor().get()?;
    let collectible = host
        .state()
        .collectibles
        .get(&token_id)
        .ok_or(CustomContractError::CollectibleNotFound)?
        .clone();
    ensure!(
        collectible.owner == Address::Account(sender),
        CustomContractError::NotAuthorized.into()
    );
    ensure!(
        collectible.status == CollectibleStatus::Valid,
        CustomContractError::CollectibleNotRefundable.into()
    );
    let drop = host
        .state()
        .drops
        .get(&collectible.drop_id)
        .ok_or(CustomContractError::DropNotFound)?
        .clone();
    ensure!(
        drop.status == DropStatus::Cancelled,
        CustomContractError::DropNotCancelled.into()
    );
    ensure!(
        !drop.settled,
        CustomContractError::DropAlreadySettled.into()
    );
    {
        let (state, _) = host.state_and_builder();
        state.burn_collectible(&token_id, &collectible.owner)?;
    }
    {
        let state = host.state_mut();
        let mut stored_collectible = state
            .collectibles
            .get_mut(&token_id)
            .ok_or(CustomContractError::CollectibleNotFound)?;
        stored_collectible.status = CollectibleStatus::Refunded;
    }
    {
        let state = host.state_mut();
        let mut stored_drop = state
            .drops
            .get_mut(&collectible.drop_id)
            .ok_or(CustomContractError::DropNotFound)?;
        stored_drop.refunded += 1;
        stored_drop.escrow = Amount::from_micro_ccd(
            stored_drop
                .escrow
                .micro_ccd()
                .checked_sub(collectible.paid_price.micro_ccd())
                .ok_or(CustomContractError::CollectibleNotRefundable)?,
        );
    }
    if collectible.paid_price.micro_ccd() > 0 {
        host.invoke_transfer(&sender, collectible.paid_price)?;
    }
    logger.log(&StoreEvent::CollectibleRefunded {
        token_id,
        drop_id: collectible.drop_id,
        fan: sender,
        amount: collectible.paid_price,
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Fees
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanStore",
    name = "withdrawFees",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn withdraw_fees(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let admin = sender_account(ctx)?;
    ensure!(
        admin == host.state().admin,
        CustomContractError::NotAdmin.into()
    );
    let amount = host.state().platform_fees;
    if amount.micro_ccd() > 0 {
        host.state_mut().platform_fees = Amount::zero();
        host.invoke_transfer(&admin, amount)?;
    }
    logger.log(&StoreEvent::FeesWithdrawn { admin, amount })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanStore",
    name = "getDrop",
    parameter = "DropId",
    error = "ContractError",
    return_value = "Option<Drop>"
)]
fn get_drop(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Drop>> {
    let drop_id: DropId = ctx.parameter_cursor().get()?;
    Ok(host.state().drops.get(&drop_id).map(|drop| (*drop).clone()))
}

#[receive(
    contract = "FanStore",
    name = "getOrder",
    parameter = "OrderId",
    error = "ContractError",
    return_value = "Option<Order>"
)]
fn get_order(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Order>> {
    let order_id: OrderId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .orders
        .get(&order_id)
        .map(|order| (*order).clone()))
}

#[receive(
    contract = "FanStore",
    name = "getCollectible",
    parameter = "CollectibleId",
    error = "ContractError",
    return_value = "Option<Collectible>"
)]
fn get_collectible(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<Option<Collectible>> {
    let token_id: CollectibleId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .collectibles
        .get(&token_id)
        .map(|collectible| (*collectible).clone()))
}

#[receive(
    contract = "FanStore",
    name = "getTierDiscount",
    parameter = "GetTierDiscountParams",
    error = "ContractError",
    return_value = "Option<u16>"
)]
fn get_tier_discount(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<u16>> {
    let params: GetTierDiscountParams = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .tier_discounts
        .get(&(params.drop_id, params.tier))
        .map(|discount| *discount))
}

#[receive(
    contract = "FanStore",
    name = "getFanDropCount",
    parameter = "GetFanDropCountParams",
    error = "ContractError",
    return_value = "u32"
)]
fn get_fan_drop_count(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<u32> {
    let params: GetFanDropCountParams = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .fan_drop_count
        .get(&(params.fan, params.drop_id))
        .map(|count| *count)
        .unwrap_or(0))
}

#[receive(
    contract = "FanStore",
    name = "getPlatformFees",
    return_value = "Amount"
)]
fn get_platform_fees(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<Amount> {
    Ok(host.state().platform_fees)
}

#[receive(
    contract = "FanStore",
    name = "getRegistry",
    return_value = "ContractAddress"
)]
fn get_registry(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<ContractAddress> {
    Ok(host.state().registry)
}

#[receive(
    contract = "FanStore",
    name = "getMembership",
    return_value = "ContractAddress"
)]
fn get_membership(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<ContractAddress> {
    Ok(host.state().membership)
}

// ---------------------------------------------------------------------------
// CIS-2
// ---------------------------------------------------------------------------

type TransferParameter = TransferParams<CollectibleId, CollectibleAmount>;

#[receive(
    contract = "FanStore",
    name = "transfer",
    parameter = "TransferParameter",
    error = "ContractError",
    enable_logger,
    mutable
)]
fn contract_transfer(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let TransferParams(transfers): TransferParameter = ctx.parameter_cursor().get()?;
    let sender = ctx.sender();
    for Transfer {
        token_id,
        amount,
        from,
        to,
        data,
    } in transfers
    {
        let (collectible, drop) = {
            let collectible = host
                .state()
                .collectibles
                .get(&token_id)
                .ok_or(ContractError::InvalidTokenId)?
                .clone();
            let drop = host
                .state()
                .drops
                .get(&collectible.drop_id)
                .ok_or(CustomContractError::DropNotFound)?
                .clone();
            (collectible, drop)
        };
        ensure!(
            collectible.status == CollectibleStatus::Valid,
            CustomContractError::CollectibleNotValid.into()
        );
        ensure!(
            drop.transferable,
            CustomContractError::CollectibleNotTransferable.into()
        );
        ensure!(
            drop.status == DropStatus::Active,
            CustomContractError::DropNotActive.into()
        );
        ensure!(
            from == sender || host.state().is_operator(&sender, &from),
            ContractError::Unauthorized
        );
        let to_address = to.address();
        {
            let (state, builder) = host.state_and_builder();
            state.transfer_collectible(&token_id, amount, &from, &to_address, builder)?;
        }
        logger.log(&Cis2Event::Transfer(TransferEvent {
            token_id,
            amount,
            from,
            to: to_address,
        }))?;
        if let Receiver::Contract(address, function) = to {
            let parameter = OnReceivingCis2Params {
                token_id,
                amount,
                from,
                data,
            };
            host.invoke_contract(
                &address,
                &parameter,
                function.as_entrypoint_name(),
                Amount::zero(),
            )?;
        }
    }
    Ok(())
}

#[receive(
    contract = "FanStore",
    name = "updateOperator",
    parameter = "UpdateOperatorParams",
    error = "ContractError",
    enable_logger,
    mutable
)]
fn contract_update_operator(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let UpdateOperatorParams(params) = ctx.parameter_cursor().get()?;
    let sender = ctx.sender();
    for param in params {
        {
            let (state, builder) = host.state_and_builder();
            match param.update {
                OperatorUpdate::Add => state.add_operator(&sender, &param.operator, builder),
                OperatorUpdate::Remove => state.remove_operator(&sender, &param.operator),
            }
        }
        logger.log(
            &Cis2Event::<CollectibleId, CollectibleAmount>::UpdateOperator(UpdateOperatorEvent {
                owner: sender,
                operator: param.operator,
                update: param.update,
            }),
        )?;
    }
    Ok(())
}

#[receive(
    contract = "FanStore",
    name = "operatorOf",
    parameter = "OperatorOfQueryParams",
    return_value = "OperatorOfQueryResponse",
    error = "ContractError"
)]
fn contract_operator_of(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<OperatorOfQueryResponse> {
    let params: OperatorOfQueryParams = ctx.parameter_cursor().get()?;
    let mut response = Vec::with_capacity(params.queries.len());
    for query in params.queries {
        response.push(host.state().is_operator(&query.address, &query.owner));
    }
    Ok(OperatorOfQueryResponse::from(response))
}

type ContractBalanceOfQueryParams = BalanceOfQueryParams<CollectibleId>;
type ContractBalanceOfQueryResponse = BalanceOfQueryResponse<CollectibleAmount>;

#[receive(
    contract = "FanStore",
    name = "balanceOf",
    parameter = "ContractBalanceOfQueryParams",
    return_value = "ContractBalanceOfQueryResponse",
    error = "ContractError"
)]
fn contract_balance_of(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<ContractBalanceOfQueryResponse> {
    let params: ContractBalanceOfQueryParams = ctx.parameter_cursor().get()?;
    let mut response = Vec::with_capacity(params.queries.len());
    for query in params.queries {
        response.push(host.state().balance(&query.token_id, &query.address)?);
    }
    Ok(ContractBalanceOfQueryResponse::from(response))
}

type ContractTokenMetadataQueryParams = TokenMetadataQueryParams<CollectibleId>;

#[receive(
    contract = "FanStore",
    name = "tokenMetadata",
    parameter = "ContractTokenMetadataQueryParams",
    return_value = "TokenMetadataQueryResponse",
    error = "ContractError"
)]
fn contract_token_metadata(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<TokenMetadataQueryResponse> {
    let params: ContractTokenMetadataQueryParams = ctx.parameter_cursor().get()?;
    let mut response = Vec::with_capacity(params.queries.len());
    for token_id in params.queries {
        ensure!(
            host.state().contains_collectible(&token_id),
            ContractError::InvalidTokenId
        );
        response.push(MetadataUrl {
            url: build_collectible_metadata_url(host, token_id)?,
            hash: None,
        });
    }
    Ok(TokenMetadataQueryResponse::from(response))
}

#[receive(
    contract = "FanStore",
    name = "supports",
    parameter = "SupportsQueryParams",
    return_value = "SupportsQueryResponse",
    error = "ContractError"
)]
fn contract_supports(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<SupportsQueryResponse> {
    let params: SupportsQueryParams = ctx.parameter_cursor().get()?;
    let mut response = Vec::with_capacity(params.queries.len());
    for std_id in params.queries {
        if SUPPORTS_STANDARDS.contains(&std_id.as_standard_identifier()) {
            response.push(SupportResult::Support);
        } else {
            response.push(host.state().have_implementors(&std_id));
        }
    }
    Ok(SupportsQueryResponse::from(response))
}
