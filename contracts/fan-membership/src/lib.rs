//! FanMembership
//!
//! Subscription tiers and entitlements for a fan network on Concordium.
//!
//! The contract is the entitlement ledger, not the checkout. It can accept a
//! CCD/PLT payment directly, or an authorised relayer can grant a subscription
//! after a fiat payment has been confirmed off-chain.
//!
//! It depends on FanRegistry for two checks:
//!   - the profile is currently verified (issuer active, creator approved,
//!     attestation unexpired), and
//!   - the caller setting a tier is the profile owner.
//!
//! It deliberately does not decide whether a fan is a real person. That is the
//! registry's job. A caller that needs both checks should ask both contracts.

#![no_std]

use concordium_cis2::*;
use concordium_std::*;

pub const SUPPORTS_STANDARDS: [StandardIdentifier<'static>; 2] =
    [CIS0_STANDARD_IDENTIFIER, CIS2_STANDARD_IDENTIFIER];

pub type ProfileId = u64;
pub type MembershipTokenId = TokenIdU32;
pub type MembershipAmount = TokenAmountU8;
pub type ContractResult<T> = Result<T, ContractError>;

// ---------------------------------------------------------------------------
// State values
// ---------------------------------------------------------------------------

#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct Tier {
    pub price: Amount,
    pub duration_seconds: u64,
    pub benefits_hash: String,
    pub metadata_url: String,
    pub metadata_hash: Option<[u8; 32]>,
    pub active: bool,
}

#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct Subscription {
    pub tier: u16,
    pub started_at: Timestamp,
    pub expires_at: Timestamp,
    pub auto_renew: bool,
    pub token_id: Option<MembershipTokenId>,
}

#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct MembershipToken {
    pub profile_id: ProfileId,
    pub tier: u16,
    pub owner: Address,
    pub issued_at: Timestamp,
    pub expires_at: Timestamp,
    pub metadata_url: String,
    pub metadata_hash: Option<[u8; 32]>,
}

#[derive(Serial, DeserialWithState, Deletable)]
#[concordium(state_parameter = "S")]
pub struct AddressState<S = StateApi> {
    pub owned_tokens: StateSet<MembershipTokenId, S>,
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
    pub admin: AccountAddress,
    pub platform_fee_bps: u16,
    pub next_token_id: u32,
    pub tiers: StateMap<(ProfileId, u16), Tier, S>,
    pub subscriptions: StateMap<(AccountAddress, ProfileId), Subscription, S>,
    pub tokens: StateMap<MembershipTokenId, MembershipToken, S>,
    pub address_state: StateMap<Address, AddressState<S>, S>,
    pub all_tokens: StateSet<MembershipTokenId, S>,
}

impl State {
    fn mint_membership_token(
        &mut self,
        token_id: MembershipTokenId,
        token: MembershipToken,
        owner: &Address,
        state_builder: &mut StateBuilder,
    ) -> ContractResult<()> {
        ensure!(
            self.tokens.insert(token_id, token).is_none(),
            ContractError::TokenIdAlreadyExists
        );
        self.all_tokens.insert(token_id);
        let mut owner_state = self
            .address_state
            .entry(*owner)
            .or_insert_with(|| AddressState::empty(state_builder));
        owner_state.owned_tokens.insert(token_id);
        Ok(())
    }

    fn update_membership_token(
        &mut self,
        token_id: MembershipTokenId,
        tier: u16,
        expires_at: Timestamp,
        metadata_url: String,
        metadata_hash: Option<[u8; 32]>,
    ) -> ContractResult<()> {
        let mut token = self
            .tokens
            .get_mut(&token_id)
            .ok_or(ContractError::TokenNotFound)?;
        token.tier = tier;
        token.expires_at = expires_at;
        token.metadata_url = metadata_url;
        token.metadata_hash = metadata_hash;
        Ok(())
    }

    fn membership_token(&self, token_id: &MembershipTokenId) -> Option<MembershipToken> {
        self.tokens.get(token_id).map(|token| (*token).clone())
    }

    fn balance(
        &self,
        token_id: &MembershipTokenId,
        address: &Address,
    ) -> ContractResult<MembershipAmount> {
        ensure!(
            self.tokens.get(token_id).is_some(),
            ContractError::TokenNotFound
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
// Errors
// ---------------------------------------------------------------------------

#[derive(Debug, PartialEq, Eq, Reject, Serial, Deserial, SchemaType)]
pub enum ContractError {
    #[from(ParseError)]
    ParseParamsError,
    LogFull,
    LogMalformed,
    OnlyAccount,
    NotAdmin,
    NotProfileOwner,
    ProfileNotVerified,
    TierNotFound,
    TierInactive,
    InvalidPayment,
    InvalidDuration,
    InvalidFee,
    SubscriptionNotFound,
    InvokeContractError,
    TransferError,
    TokenIdAlreadyExists,
    TokenNotFound,
    MembershipNotTransferable,
    InvalidMetadataUrl,
}

impl From<LogError> for ContractError {
    fn from(le: LogError) -> Self {
        match le {
            LogError::Full => Self::LogFull,
            LogError::Malformed => Self::LogMalformed,
        }
    }
}

impl<T> From<CallContractError<T>> for ContractError {
    fn from(_: CallContractError<T>) -> Self {
        Self::InvokeContractError
    }
}

impl From<TransferError> for ContractError {
    fn from(_: TransferError) -> Self {
        Self::TransferError
    }
}

// ---------------------------------------------------------------------------
// Parameters
// ---------------------------------------------------------------------------

#[derive(Serialize, SchemaType)]
pub struct InitParams {
    pub registry: ContractAddress,
    pub admin: Option<AccountAddress>,
    pub platform_fee_bps: u16,
}

#[derive(Serialize, SchemaType)]
pub struct SetTierParams {
    pub profile_id: ProfileId,
    pub tier: u16,
    pub price: Amount,
    pub duration_seconds: u64,
    pub benefits_hash: String,
    pub metadata_url: String,
    pub metadata_hash: Option<[u8; 32]>,
    pub active: bool,
}

#[derive(Serialize, SchemaType)]
pub struct SubscribeParams {
    pub profile_id: ProfileId,
    pub tier: u16,
    pub auto_renew: bool,
}

#[derive(Serialize, SchemaType)]
pub struct GrantSubscriptionParams {
    pub fan: AccountAddress,
    pub profile_id: ProfileId,
    pub tier: u16,
    pub duration_seconds: u64,
    pub reference: String,
}

#[derive(Serialize, SchemaType)]
pub struct HasAccessParams {
    pub fan: AccountAddress,
    pub profile_id: ProfileId,
    pub min_tier: u16,
}

#[derive(Serialize, SchemaType)]
pub struct GetSubscriptionParams {
    pub fan: AccountAddress,
    pub profile_id: ProfileId,
}

#[derive(Serialize, SchemaType)]
pub struct GetTierParams {
    pub profile_id: ProfileId,
    pub tier: u16,
}

#[derive(Serialize, SchemaType)]
pub struct GetMembershipTokenParams {
    pub token_id: MembershipTokenId,
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq)]
pub enum MembershipEvent {
    TierSet {
        profile_id: ProfileId,
        tier: u16,
        price: Amount,
        duration_seconds: u64,
        metadata_url: String,
        active: bool,
    },
    Subscribed {
        fan: AccountAddress,
        profile_id: ProfileId,
        tier: u16,
        expires_at: Timestamp,
        paid: Amount,
        token_id: MembershipTokenId,
    },
    SubscriptionGranted {
        fan: AccountAddress,
        profile_id: ProfileId,
        tier: u16,
        expires_at: Timestamp,
        reference: String,
        token_id: MembershipTokenId,
    },
    SubscriptionCancelled {
        fan: AccountAddress,
        profile_id: ProfileId,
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
        Address::Contract(_) => Err(ContractError::OnlyAccount),
    }
}

fn ensure_admin<S: HasStateApi>(
    ctx: &impl HasReceiveContext,
    state: &State<S>,
) -> ContractResult<AccountAddress> {
    let sender = sender_account(ctx)?;
    ensure!(sender == state.admin, ContractError::NotAdmin);
    Ok(sender)
}

fn registry_is_profile_verified(
    host: &mut Host<State>,
    registry: ContractAddress,
    profile_id: ProfileId,
) -> ContractResult<bool> {
    let (_, response) = host.invoke_contract(
        &registry,
        &profile_id,
        EntrypointName::new_unchecked("isVerifiedProfile"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(ContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn registry_profile_owner(
    host: &mut Host<State>,
    registry: ContractAddress,
    profile_id: ProfileId,
) -> ContractResult<Option<AccountAddress>> {
    let (_, response) = host.invoke_contract(
        &registry,
        &profile_id,
        EntrypointName::new_unchecked("getProfileOwner"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(ContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn next_expiry(
    existing: Option<Timestamp>,
    now: Timestamp,
    duration_seconds: u64,
) -> ContractResult<Timestamp> {
    let start = match existing {
        Some(expiry) if expiry > now => expiry,
        _ => now,
    };
    start
        .checked_add(Duration::from_seconds(duration_seconds))
        .ok_or(ContractError::InvalidDuration)
}

#[allow(clippy::too_many_arguments)]
fn sync_membership_token(
    host: &mut Host<State>,
    fan: AccountAddress,
    profile_id: ProfileId,
    tier_id: u16,
    tier: &Tier,
    now: Timestamp,
    expires_at: Timestamp,
    existing_token: Option<MembershipTokenId>,
    logger: &mut impl HasLogger,
) -> ContractResult<MembershipTokenId> {
    let token_id = match existing_token {
        Some(token_id) if host.state().tokens.get(&token_id).is_some() => {
            host.state_mut().update_membership_token(
                token_id,
                tier_id,
                expires_at,
                tier.metadata_url.clone(),
                tier.metadata_hash,
            )?;
            token_id
        }
        _ => {
            let token_id = MembershipTokenId::from(host.state().next_token_id);
            let token = MembershipToken {
                profile_id,
                tier: tier_id,
                owner: Address::Account(fan),
                issued_at: now,
                expires_at,
                metadata_url: tier.metadata_url.clone(),
                metadata_hash: tier.metadata_hash,
            };
            let (state, builder) = host.state_and_builder();
            state.next_token_id += 1;
            state.mint_membership_token(token_id, token, &Address::Account(fan), builder)?;
            logger.log(&Cis2Event::<MembershipTokenId, MembershipAmount>::Mint(
                MintEvent {
                    token_id,
                    amount: 1.into(),
                    owner: Address::Account(fan),
                },
            ))?;
            token_id
        }
    };

    logger.log(
        &Cis2Event::<MembershipTokenId, MembershipAmount>::TokenMetadata(TokenMetadataEvent {
            token_id,
            metadata_url: MetadataUrl {
                url: tier.metadata_url.clone(),
                hash: tier.metadata_hash,
            },
        }),
    )?;
    Ok(token_id)
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

#[init(
    contract = "FanMembership",
    parameter = "InitParams",
    event = "MembershipEvent"
)]
fn init(ctx: &InitContext, state_builder: &mut StateBuilder) -> InitResult<State> {
    let params: InitParams = ctx.parameter_cursor().get()?;
    ensure!(params.platform_fee_bps <= 1_000);
    let admin = params.admin.unwrap_or_else(|| ctx.init_origin());
    Ok(State {
        registry: params.registry,
        admin,
        platform_fee_bps: params.platform_fee_bps,
        next_token_id: 0,
        tiers: state_builder.new_map(),
        subscriptions: state_builder.new_map(),
        tokens: state_builder.new_map(),
        address_state: state_builder.new_map(),
        all_tokens: state_builder.new_set(),
    })
}

// ---------------------------------------------------------------------------
// Tier management
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanMembership",
    name = "setTier",
    parameter = "SetTierParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn set_tier(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let params: SetTierParams = ctx.parameter_cursor().get()?;
    ensure!(params.duration_seconds > 0, ContractError::InvalidDuration);
    ensure!(
        !params.metadata_url.trim().is_empty(),
        ContractError::InvalidMetadataUrl
    );

    let registry = host.state().registry;
    ensure!(
        registry_is_profile_verified(host, registry, params.profile_id)?,
        ContractError::ProfileNotVerified
    );
    let owner = registry_profile_owner(host, registry, params.profile_id)?
        .ok_or(ContractError::ProfileNotVerified)?;
    ensure!(sender == owner, ContractError::NotProfileOwner);

    let _ = host.state_mut().tiers.insert(
        (params.profile_id, params.tier),
        Tier {
            price: params.price,
            duration_seconds: params.duration_seconds,
            benefits_hash: params.benefits_hash,
            metadata_url: params.metadata_url.clone(),
            metadata_hash: params.metadata_hash,
            active: params.active,
        },
    );
    logger.log(&MembershipEvent::TierSet {
        profile_id: params.profile_id,
        tier: params.tier,
        price: params.price,
        duration_seconds: params.duration_seconds,
        metadata_url: params.metadata_url,
        active: params.active,
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Subscriptions
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanMembership",
    name = "subscribe",
    parameter = "SubscribeParams",
    error = "ContractError",
    payable,
    mutable,
    enable_logger
)]
fn subscribe(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    amount: Amount,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let fan = sender_account(ctx)?;
    let params: SubscribeParams = ctx.parameter_cursor().get()?;

    let tier = host
        .state()
        .tiers
        .get(&(params.profile_id, params.tier))
        .map(|tier| (*tier).clone())
        .ok_or(ContractError::TierNotFound)?;
    ensure!(tier.active, ContractError::TierInactive);
    ensure!(amount == tier.price, ContractError::InvalidPayment);

    let registry = host.state().registry;
    ensure!(
        registry_is_profile_verified(host, registry, params.profile_id)?,
        ContractError::ProfileNotVerified
    );
    let owner = registry_profile_owner(host, registry, params.profile_id)?
        .ok_or(ContractError::ProfileNotVerified)?;

    let now = ctx.metadata().slot_time();
    let existing = host
        .state()
        .subscriptions
        .get(&(fan, params.profile_id))
        .map(|subscription| (*subscription).clone());
    let expires_at = next_expiry(
        existing
            .as_ref()
            .map(|subscription| subscription.expires_at),
        now,
        tier.duration_seconds,
    )?;
    let started_at = existing
        .as_ref()
        .map(|subscription| subscription.started_at)
        .unwrap_or(now);

    let platform_fee_bps = host.state().platform_fee_bps as u128;
    let fee_micro = (amount.micro_ccd() as u128 * platform_fee_bps / 10_000) as u64;
    let payout = Amount::from_micro_ccd(amount.micro_ccd() - fee_micro);
    if payout.micro_ccd() > 0 {
        host.invoke_transfer(&owner, payout)?;
    }

    let token_id = sync_membership_token(
        host,
        fan,
        params.profile_id,
        params.tier,
        &tier,
        now,
        expires_at,
        existing
            .as_ref()
            .and_then(|subscription| subscription.token_id),
        logger,
    )?;

    let _ = host.state_mut().subscriptions.insert(
        (fan, params.profile_id),
        Subscription {
            tier: params.tier,
            started_at,
            expires_at,
            auto_renew: params.auto_renew,
            token_id: Some(token_id),
        },
    );
    logger.log(&MembershipEvent::Subscribed {
        fan,
        profile_id: params.profile_id,
        tier: params.tier,
        expires_at,
        paid: amount,
        token_id,
    })?;
    Ok(())
}

/// Grant a subscription after an off-chain payment has been confirmed.
/// This is the fiat path: the platform's billing service calls this entrypoint.
#[receive(
    contract = "FanMembership",
    name = "grantSubscription",
    parameter = "GrantSubscriptionParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn grant_subscription(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    ensure_admin(ctx, host.state())?;
    let params: GrantSubscriptionParams = ctx.parameter_cursor().get()?;
    ensure!(params.duration_seconds > 0, ContractError::InvalidDuration);

    let tier = host
        .state()
        .tiers
        .get(&(params.profile_id, params.tier))
        .map(|tier| (*tier).clone())
        .ok_or(ContractError::TierNotFound)?;
    ensure!(tier.active, ContractError::TierInactive);

    let registry = host.state().registry;
    ensure!(
        registry_is_profile_verified(host, registry, params.profile_id)?,
        ContractError::ProfileNotVerified
    );

    let now = ctx.metadata().slot_time();
    let existing = host
        .state()
        .subscriptions
        .get(&(params.fan, params.profile_id))
        .map(|subscription| (*subscription).clone());
    let expires_at = next_expiry(
        existing
            .as_ref()
            .map(|subscription| subscription.expires_at),
        now,
        params.duration_seconds,
    )?;
    let started_at = existing
        .as_ref()
        .map(|subscription| subscription.started_at)
        .unwrap_or(now);

    let token_id = sync_membership_token(
        host,
        params.fan,
        params.profile_id,
        params.tier,
        &tier,
        now,
        expires_at,
        existing
            .as_ref()
            .and_then(|subscription| subscription.token_id),
        logger,
    )?;

    let _ = host.state_mut().subscriptions.insert(
        (params.fan, params.profile_id),
        Subscription {
            tier: params.tier,
            started_at,
            expires_at,
            auto_renew: false,
            token_id: Some(token_id),
        },
    );
    logger.log(&MembershipEvent::SubscriptionGranted {
        fan: params.fan,
        profile_id: params.profile_id,
        tier: params.tier,
        expires_at,
        reference: params.reference,
        token_id,
    })?;
    Ok(())
}

#[receive(
    contract = "FanMembership",
    name = "cancel",
    parameter = "ProfileId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn cancel(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let fan = sender_account(ctx)?;
    let profile_id: ProfileId = ctx.parameter_cursor().get()?;
    {
        let mut subscription = host
            .state_mut()
            .subscriptions
            .get_mut(&(fan, profile_id))
            .ok_or(ContractError::SubscriptionNotFound)?;
        subscription.auto_renew = false;
    }
    logger.log(&MembershipEvent::SubscriptionCancelled { fan, profile_id })?;
    Ok(())
}

#[receive(
    contract = "FanMembership",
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
    let admin = ensure_admin(ctx, host.state())?;
    let amount = host.self_balance();
    if amount.micro_ccd() > 0 {
        host.invoke_transfer(&admin, amount)?;
    }
    logger.log(&MembershipEvent::FeesWithdrawn { admin, amount })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanMembership",
    name = "hasAccess",
    parameter = "HasAccessParams",
    error = "ContractError",
    return_value = "bool"
)]
fn has_access(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<bool> {
    let params: HasAccessParams = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    Ok(host
        .state()
        .subscriptions
        .get(&(params.fan, params.profile_id))
        .map(|subscription| subscription.expires_at > now && subscription.tier >= params.min_tier)
        .unwrap_or(false))
}

#[receive(
    contract = "FanMembership",
    name = "getSubscription",
    parameter = "GetSubscriptionParams",
    error = "ContractError",
    return_value = "Option<Subscription>"
)]
fn get_subscription(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<Option<Subscription>> {
    let params: GetSubscriptionParams = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .subscriptions
        .get(&(params.fan, params.profile_id))
        .map(|subscription| (*subscription).clone()))
}

#[receive(
    contract = "FanMembership",
    name = "getTier",
    parameter = "GetTierParams",
    error = "ContractError",
    return_value = "Option<Tier>"
)]
fn get_tier(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Tier>> {
    let params: GetTierParams = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .tiers
        .get(&(params.profile_id, params.tier))
        .map(|tier| (*tier).clone()))
}

#[receive(
    contract = "FanMembership",
    name = "getMembershipToken",
    parameter = "GetMembershipTokenParams",
    error = "ContractError",
    return_value = "Option<MembershipToken>"
)]
fn get_membership_token(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<Option<MembershipToken>> {
    let params: GetMembershipTokenParams = ctx.parameter_cursor().get()?;
    Ok(host.state().membership_token(&params.token_id))
}

// ---------------------------------------------------------------------------
// CIS-2 membership badge
// ---------------------------------------------------------------------------

type TransferParameter = TransferParams<MembershipTokenId, MembershipAmount>;

#[receive(
    contract = "FanMembership",
    name = "transfer",
    parameter = "TransferParameter",
    error = "ContractError"
)]
fn contract_transfer(ctx: &ReceiveContext, _host: &Host<State>) -> ContractResult<()> {
    let TransferParams(transfers): TransferParameter = ctx.parameter_cursor().get()?;
    for transfer in transfers {
        ensure!(
            transfer.amount == 0.into(),
            ContractError::MembershipNotTransferable
        );
    }
    Ok(())
}

#[receive(
    contract = "FanMembership",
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
            &Cis2Event::<MembershipTokenId, MembershipAmount>::UpdateOperator(
                UpdateOperatorEvent {
                    owner: sender,
                    operator: param.operator,
                    update: param.update,
                },
            ),
        )?;
    }
    Ok(())
}

#[receive(
    contract = "FanMembership",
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

type ContractBalanceOfQueryParams = BalanceOfQueryParams<MembershipTokenId>;
type ContractBalanceOfQueryResponse = BalanceOfQueryResponse<MembershipAmount>;

#[receive(
    contract = "FanMembership",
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

type ContractTokenMetadataQueryParams = TokenMetadataQueryParams<MembershipTokenId>;

#[receive(
    contract = "FanMembership",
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
        let token = host
            .state()
            .membership_token(&token_id)
            .ok_or(ContractError::TokenNotFound)?;
        response.push(MetadataUrl {
            url: token.metadata_url,
            hash: token.metadata_hash,
        });
    }
    Ok(TokenMetadataQueryResponse::from(response))
}

#[receive(
    contract = "FanMembership",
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

#[receive(
    contract = "FanMembership",
    name = "getPlatformFeeBps",
    return_value = "u16"
)]
fn get_platform_fee_bps(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<u16> {
    Ok(host.state().platform_fee_bps)
}

#[receive(
    contract = "FanMembership",
    name = "getRegistry",
    return_value = "ContractAddress"
)]
fn get_registry(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<ContractAddress> {
    Ok(host.state().registry)
}
