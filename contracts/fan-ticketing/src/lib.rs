//! FanTicketing
//!
//! Gated event ticketing for a Concordium fan network.
//!
//! Tickets are CIS-2 non-fungible tokens. The contract owns the primary sale,
//! the optional resale market, and the gate check. It does not decide whether a
//! fan is a real person; that is `FanRegistry`. It does not decide what tier a
//! fan has; that is `FanMembership`.
//!
//! Primary sale money is held in escrow until the event starts. That makes
//! refunds possible if the organiser cancels before the event. Resale money is
//! also held in escrow until settlement, so a cancelled event can refund the
//! resale buyer instead of leaving them with a claim against the seller.

#![no_std]

use concordium_cis2::*;
use concordium_std::*;

pub const TOKEN_METADATA_BASE_URL: &str = "https://some.example/ticket/";

pub const SUPPORTS_STANDARDS: [StandardIdentifier<'static>; 2] =
    [CIS0_STANDARD_IDENTIFIER, CIS2_STANDARD_IDENTIFIER];

pub type TicketId = TokenIdU32;
pub type TicketAmount = TokenAmountU8;
pub type EventId = u64;
pub type ProfileId = u64;

// ---------------------------------------------------------------------------
// State values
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
    EventNotFound,
    EventNotActive,
    EventAlreadySettled,
    EventNotCancelled,
    EventNotStarted,
    EventStarted,
    SaleNotOpen,
    SaleClosed,
    SoldOut,
    InvalidQuantity,
    PerFanLimitExceeded,
    InvalidPayment,
    InvalidTimeWindow,
    InvalidCapacity,
    InvalidResaleCap,
    TicketNotFound,
    TicketNotValid,
    TicketNotTransferable,
    TicketListed,
    TokenIdAlreadyExists,
    ResaleNotAllowed,
    ResalePriceTooHigh,
    ListingNotFound,
    NotTicketOwner,
    NotListingSeller,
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
pub enum EventStatus {
    Active,
    Cancelled,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub enum TicketStatus {
    Valid,
    Scanned,
    Refunded,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct Event {
    pub profile_id: ProfileId,
    pub name: String,
    pub venue: String,
    pub starts_at: Timestamp,
    pub ends_at: Timestamp,
    pub sale_start: Timestamp,
    pub sale_end: Timestamp,
    pub min_tier: u16,
    pub requires_verification: bool,
    pub max_tickets_per_fan: u16,
    pub price: Amount,
    pub capacity: u32,
    pub sold: u32,
    pub refunded_primary: u32,
    pub refunded_resale: u32,
    pub resale_allowed: bool,
    pub resale_cap_bps: u16,
    pub transferable: bool,
    pub status: EventStatus,
    pub settled: bool,
    pub metadata_url: String,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct Ticket {
    pub event_id: EventId,
    pub profile_id: ProfileId,
    pub owner: Address,
    pub original_price: Amount,
    pub status: TicketStatus,
    pub scanned_at: Option<Timestamp>,
    pub resold: bool,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct Listing {
    pub seller: AccountAddress,
    pub price: Amount,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq, Clone)]
pub struct ResaleEscrow {
    pub seller: AccountAddress,
    pub buyer: AccountAddress,
    pub price: Amount,
}

#[derive(Serial, DeserialWithState, Deletable)]
#[concordium(state_parameter = "S")]
pub struct AddressState<S = StateApi> {
    pub owned_tokens: StateSet<TicketId, S>,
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
    pub next_event_id: EventId,
    pub next_ticket_id: u32,
    pub events: StateMap<EventId, Event, S>,
    pub tickets: StateMap<TicketId, Ticket, S>,
    pub listings: StateMap<TicketId, Listing, S>,
    pub resale_escrows: StateMap<TicketId, ResaleEscrow, S>,
    pub event_resales: StateMap<EventId, StateSet<TicketId, S>, S>,
    pub fan_event_count: StateMap<(AccountAddress, EventId), u32, S>,
    pub address_state: StateMap<Address, AddressState<S>, S>,
    pub all_tokens: StateSet<TicketId, S>,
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
            next_event_id: 0,
            next_ticket_id: 0,
            events: state_builder.new_map(),
            tickets: state_builder.new_map(),
            listings: state_builder.new_map(),
            resale_escrows: state_builder.new_map(),
            event_resales: state_builder.new_map(),
            fan_event_count: state_builder.new_map(),
            address_state: state_builder.new_map(),
            all_tokens: state_builder.new_set(),
        }
    }

    fn mint(
        &mut self,
        token: TicketId,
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

    fn contains_token(&self, token_id: &TicketId) -> bool {
        self.all_tokens.contains(token_id)
    }

    fn balance(&self, token_id: &TicketId, address: &Address) -> ContractResult<TicketAmount> {
        ensure!(self.contains_token(token_id), ContractError::InvalidTokenId);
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

    fn transfer(
        &mut self,
        token_id: &TicketId,
        amount: TicketAmount,
        from: &Address,
        to: &Address,
        state_builder: &mut StateBuilder,
    ) -> ContractResult<()> {
        ensure!(self.contains_token(token_id), ContractError::InvalidTokenId);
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
        if let Some(mut ticket) = self.tickets.get_mut(token_id) {
            ticket.owner = *to;
        }
        Ok(())
    }

    fn burn(&mut self, token_id: &TicketId, owner: &Address) -> ContractResult<()> {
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
pub struct CreateEventParams {
    pub profile_id: ProfileId,
    pub name: String,
    pub venue: String,
    pub starts_at: Timestamp,
    pub ends_at: Timestamp,
    pub sale_start: Timestamp,
    pub sale_end: Timestamp,
    pub min_tier: u16,
    pub requires_verification: bool,
    pub max_tickets_per_fan: u16,
    pub price: Amount,
    pub capacity: u32,
    pub resale_allowed: bool,
    pub resale_cap_bps: u16,
    pub transferable: bool,
    pub metadata_url: String,
}

#[derive(Serialize, SchemaType)]
pub struct BuyTicketsParams {
    pub event_id: EventId,
    pub quantity: u16,
}

#[derive(Serialize, SchemaType)]
pub struct BuyTicketsForParams {
    pub fan: AccountAddress,
    pub event_id: EventId,
    pub quantity: u16,
}

#[derive(Serialize, SchemaType)]
pub struct ResellTicketParams {
    pub ticket_id: TicketId,
    pub price: Amount,
}

#[derive(Serialize, SchemaType)]
pub struct BuyResaleParams {
    pub ticket_id: TicketId,
}

#[derive(Serialize, SchemaType)]
pub struct ScanTicketParams {
    pub ticket_id: TicketId,
}

#[derive(Serialize, SchemaType)]
pub struct GetFanEventCountParams {
    pub fan: AccountAddress,
    pub event_id: EventId,
}

#[derive(Serialize, SchemaType)]
pub struct MembershipHasAccessParams {
    pub fan: AccountAddress,
    pub profile_id: ProfileId,
    pub min_tier: u16,
}

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq)]
pub enum TicketingEvent {
    EventCreated {
        event_id: EventId,
        profile_id: ProfileId,
        name: String,
        starts_at: Timestamp,
        sale_start: Timestamp,
        sale_end: Timestamp,
        price: Amount,
        capacity: u32,
    },
    EventCancelled {
        event_id: EventId,
    },
    EventSettled {
        event_id: EventId,
        owner: AccountAddress,
        primary_payout: Amount,
        platform_fee: Amount,
    },
    TicketsPurchased {
        event_id: EventId,
        fan: AccountAddress,
        payer: AccountAddress,
        quantity: u16,
        total: Amount,
    },
    TicketScanned {
        ticket_id: TicketId,
        event_id: EventId,
        scanned_by: AccountAddress,
        scanned_at: Timestamp,
    },
    TicketRefunded {
        ticket_id: TicketId,
        event_id: EventId,
        fan: AccountAddress,
        amount: Amount,
    },
    TicketListed {
        ticket_id: TicketId,
        seller: AccountAddress,
        price: Amount,
    },
    TicketListingCancelled {
        ticket_id: TicketId,
    },
    TicketResold {
        ticket_id: TicketId,
        event_id: EventId,
        seller: AccountAddress,
        buyer: AccountAddress,
        price: Amount,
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

fn membership_has_access(
    host: &mut Host<State>,
    membership: ContractAddress,
    fan: AccountAddress,
    profile_id: ProfileId,
    min_tier: u16,
) -> Result<bool, CustomContractError> {
    let params = MembershipHasAccessParams {
        fan,
        profile_id,
        min_tier,
    };
    let (_, response) = host.invoke_contract(
        &membership,
        &params,
        EntrypointName::new_unchecked("hasAccess"),
        Amount::zero(),
    )?;
    let mut response = response.ok_or(CustomContractError::InvokeContractError)?;
    Ok(response.get()?)
}

fn build_ticket_metadata_url(host: &Host<State>, ticket_id: TicketId) -> ContractResult<String> {
    let ticket = host
        .state()
        .tickets
        .get(&ticket_id)
        .ok_or(CustomContractError::TicketNotFound)?;
    let event = host
        .state()
        .events
        .get(&ticket.event_id)
        .ok_or(CustomContractError::EventNotFound)?;
    let base = if event.metadata_url.is_empty() {
        TOKEN_METADATA_BASE_URL.to_string()
    } else {
        event.metadata_url.clone()
    };
    Ok(format!("{}/{}", base.trim_end_matches('/'), ticket_id))
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

#[init(
    contract = "FanTicketing",
    parameter = "InitParams",
    event = "TicketingEvent"
)]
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
// Event lifecycle
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanTicketing",
    name = "createEvent",
    parameter = "CreateEventParams",
    error = "ContractError",
    return_value = "EventId",
    mutable,
    enable_logger
)]
fn create_event(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<EventId> {
    let sender = sender_account(ctx)?;
    let params: CreateEventParams = ctx.parameter_cursor().get()?;

    ensure!(
        params.capacity > 0,
        CustomContractError::InvalidCapacity.into()
    );
    ensure!(
        params.max_tickets_per_fan > 0,
        CustomContractError::InvalidQuantity.into()
    );
    ensure!(
        params.sale_start < params.sale_end,
        CustomContractError::InvalidTimeWindow.into()
    );
    ensure!(
        params.sale_end <= params.starts_at,
        CustomContractError::InvalidTimeWindow.into()
    );
    ensure!(
        params.starts_at < params.ends_at,
        CustomContractError::InvalidTimeWindow.into()
    );
    ensure!(
        params.resale_cap_bps <= 10_000,
        CustomContractError::InvalidResaleCap.into()
    );

    let registry = host.state().registry;
    ensure!(
        registry_is_verified_profile(host, registry, params.profile_id)?,
        CustomContractError::ProfileNotVerified.into()
    );
    let owner = registry_profile_owner(host, registry, params.profile_id)?
        .ok_or(CustomContractError::ProfileNotVerified)?;
    ensure!(sender == owner, CustomContractError::NotProfileOwner.into());

    let event_id = host.state().next_event_id;
    host.state_mut().next_event_id += 1;
    let _ = host.state_mut().events.insert(
        event_id,
        Event {
            profile_id: params.profile_id,
            name: params.name.clone(),
            venue: params.venue,
            starts_at: params.starts_at,
            ends_at: params.ends_at,
            sale_start: params.sale_start,
            sale_end: params.sale_end,
            min_tier: params.min_tier,
            requires_verification: params.requires_verification,
            max_tickets_per_fan: params.max_tickets_per_fan,
            price: params.price,
            capacity: params.capacity,
            sold: 0,
            refunded_primary: 0,
            refunded_resale: 0,
            resale_allowed: params.resale_allowed,
            resale_cap_bps: params.resale_cap_bps,
            transferable: params.transferable,
            status: EventStatus::Active,
            settled: false,
            metadata_url: params.metadata_url,
        },
    );
    logger.log(&TicketingEvent::EventCreated {
        event_id,
        profile_id: params.profile_id,
        name: params.name,
        starts_at: params.starts_at,
        sale_start: params.sale_start,
        sale_end: params.sale_end,
        price: params.price,
        capacity: params.capacity,
    })?;
    Ok(event_id)
}

#[receive(
    contract = "FanTicketing",
    name = "cancelEvent",
    parameter = "EventId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn cancel_event(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let event_id: EventId = ctx.parameter_cursor().get()?;
    let (status, settled, starts_at, profile_id) = {
        let event = host
            .state()
            .events
            .get(&event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        (
            event.status.clone(),
            event.settled,
            event.starts_at,
            event.profile_id,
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
        status == EventStatus::Active,
        CustomContractError::EventNotActive.into()
    );
    ensure!(!settled, CustomContractError::EventAlreadySettled.into());
    ensure!(
        ctx.metadata().slot_time() < starts_at,
        CustomContractError::EventStarted.into()
    );
    {
        let mut event = host
            .state_mut()
            .events
            .get_mut(&event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        event.status = EventStatus::Cancelled;
    }
    logger.log(&TicketingEvent::EventCancelled { event_id })?;
    Ok(())
}

#[receive(
    contract = "FanTicketing",
    name = "settleEvent",
    parameter = "EventId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn settle_event(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let event_id: EventId = ctx.parameter_cursor().get()?;
    let (status, settled, starts_at, profile_id, price, sold, refunded_primary) = {
        let event = host
            .state()
            .events
            .get(&event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        (
            event.status.clone(),
            event.settled,
            event.starts_at,
            event.profile_id,
            event.price,
            event.sold,
            event.refunded_primary,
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
        status == EventStatus::Active,
        CustomContractError::EventNotActive.into()
    );
    ensure!(!settled, CustomContractError::EventAlreadySettled.into());
    ensure!(
        ctx.metadata().slot_time() >= starts_at,
        CustomContractError::EventNotStarted.into()
    );

    let primary_count = sold
        .checked_sub(refunded_primary)
        .ok_or(CustomContractError::InvalidQuantity)?;
    let primary_total_micro = price
        .micro_ccd()
        .checked_mul(primary_count as u64)
        .ok_or(CustomContractError::InvalidPayment)?;
    let platform_fee_bps = host.state().platform_fee_bps as u128;
    let primary_fee_micro = (primary_total_micro as u128 * platform_fee_bps / 10_000) as u64;
    let primary_payout = Amount::from_micro_ccd(primary_total_micro - primary_fee_micro);
    if primary_payout.micro_ccd() > 0 {
        host.invoke_transfer(&owner, primary_payout)?;
    }

    let resale_ids: Vec<TicketId> = host
        .state()
        .event_resales
        .get(&event_id)
        .map(|set| set.iter().map(|id| *id).collect())
        .unwrap_or_default();
    let mut resale_fee_total = 0u64;
    for ticket_id in resale_ids {
        let escrow = host
            .state()
            .resale_escrows
            .get(&ticket_id)
            .map(|escrow| (*escrow).clone());
        if let Some(escrow) = escrow {
            let fee_micro = (escrow.price.micro_ccd() as u128 * platform_fee_bps / 10_000) as u64;
            let payout = Amount::from_micro_ccd(escrow.price.micro_ccd() - fee_micro);
            if payout.micro_ccd() > 0 {
                host.invoke_transfer(&escrow.seller, payout)?;
            }
            resale_fee_total += fee_micro;
            host.state_mut().resale_escrows.remove(&ticket_id);
        }
    }

    let total_fee = primary_fee_micro + resale_fee_total;
    {
        let state = host.state_mut();
        let new_fees = state.platform_fees.micro_ccd() + total_fee;
        state.platform_fees = Amount::from_micro_ccd(new_fees);
        let mut event = state
            .events
            .get_mut(&event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        event.settled = true;
        state.event_resales.remove(&event_id);
    }
    logger.log(&TicketingEvent::EventSettled {
        event_id,
        owner,
        primary_payout,
        platform_fee: Amount::from_micro_ccd(total_fee),
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Primary sale
// ---------------------------------------------------------------------------

#[allow(clippy::too_many_arguments)]
fn purchase_tickets(
    host: &mut Host<State>,
    payer: AccountAddress,
    fan: AccountAddress,
    event_id: EventId,
    quantity: u16,
    amount: Amount,
    now: Timestamp,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    ensure!(quantity > 0, CustomContractError::InvalidQuantity.into());
    let (
        price,
        max_per_fan,
        requires_verification,
        min_tier,
        profile_id,
        capacity,
        sold,
        sale_start,
        sale_end,
        status,
        settled,
    ) = {
        let event = host
            .state()
            .events
            .get(&event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        (
            event.price,
            event.max_tickets_per_fan,
            event.requires_verification,
            event.min_tier,
            event.profile_id,
            event.capacity,
            event.sold,
            event.sale_start,
            event.sale_end,
            event.status.clone(),
            event.settled,
        )
    };
    ensure!(
        status == EventStatus::Active,
        CustomContractError::EventNotActive.into()
    );
    ensure!(!settled, CustomContractError::EventAlreadySettled.into());
    ensure!(now >= sale_start, CustomContractError::SaleNotOpen.into());
    ensure!(now <= sale_end, CustomContractError::SaleClosed.into());
    let new_sold = sold
        .checked_add(quantity as u32)
        .ok_or(CustomContractError::SoldOut)?;
    ensure!(new_sold <= capacity, CustomContractError::SoldOut.into());
    ensure!(
        quantity <= max_per_fan,
        CustomContractError::PerFanLimitExceeded.into()
    );
    let already = host
        .state()
        .fan_event_count
        .get(&(fan, event_id))
        .map(|count| *count)
        .unwrap_or(0);
    ensure!(
        already + quantity as u32 <= max_per_fan as u32,
        CustomContractError::PerFanLimitExceeded.into()
    );

    let (registry, membership) = {
        let state = host.state();
        (state.registry, state.membership)
    };
    ensure!(
        registry_is_verified_profile(host, registry, profile_id)?,
        CustomContractError::ProfileNotVerified.into()
    );
    if requires_verification {
        ensure!(
            registry_is_verified_fan(host, registry, fan)?,
            CustomContractError::FanNotVerified.into()
        );
    }
    if min_tier > 0 {
        ensure!(
            membership_has_access(host, membership, fan, profile_id, min_tier)?,
            CustomContractError::SubscriptionRequired.into()
        );
    }

    let total_micro = price
        .micro_ccd()
        .checked_mul(quantity as u64)
        .ok_or(CustomContractError::InvalidPayment)?;
    ensure!(
        amount.micro_ccd() == total_micro,
        CustomContractError::InvalidPayment.into()
    );

    for _ in 0..quantity {
        let ticket_id = {
            let (state, builder) = host.state_and_builder();
            let ticket_id = TicketId::from(state.next_ticket_id);
            state.next_ticket_id += 1;
            let _ = state.tickets.insert(
                ticket_id,
                Ticket {
                    event_id,
                    profile_id,
                    owner: Address::Account(fan),
                    original_price: price,
                    status: TicketStatus::Valid,
                    scanned_at: None,
                    resold: false,
                },
            );
            state.mint(ticket_id, &Address::Account(fan), builder)?;
            ticket_id
        };
        logger.log(&Cis2Event::<TicketId, TicketAmount>::Mint(MintEvent {
            token_id: ticket_id,
            amount: 1.into(),
            owner: Address::Account(fan),
        }))?;
        logger.log(&Cis2Event::TokenMetadata::<_, TicketAmount>(
            TokenMetadataEvent {
                token_id: ticket_id,
                metadata_url: MetadataUrl {
                    url: build_ticket_metadata_url(host, ticket_id)?,
                    hash: None,
                },
            },
        ))?;
    }

    {
        let mut event = host
            .state_mut()
            .events
            .get_mut(&event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        event.sold = new_sold;
    }
    let _ = host
        .state_mut()
        .fan_event_count
        .insert((fan, event_id), already + quantity as u32);
    logger.log(&TicketingEvent::TicketsPurchased {
        event_id,
        fan,
        payer,
        quantity,
        total: amount,
    })?;
    Ok(())
}

#[receive(
    contract = "FanTicketing",
    name = "buyTickets",
    parameter = "BuyTicketsParams",
    error = "ContractError",
    payable,
    mutable,
    enable_logger
)]
fn buy_tickets(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    amount: Amount,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let fan = sender_account(ctx)?;
    let params: BuyTicketsParams = ctx.parameter_cursor().get()?;
    purchase_tickets(
        host,
        fan,
        fan,
        params.event_id,
        params.quantity,
        amount,
        ctx.metadata().slot_time(),
        logger,
    )
}

/// Buy tickets for another fan. The sender pays; the ticket owner is `fan`.
/// This is the parent/agent checkout path.
#[receive(
    contract = "FanTicketing",
    name = "buyTicketsFor",
    parameter = "BuyTicketsForParams",
    error = "ContractError",
    payable,
    mutable,
    enable_logger
)]
fn buy_tickets_for(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    amount: Amount,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let payer = sender_account(ctx)?;
    let params: BuyTicketsForParams = ctx.parameter_cursor().get()?;
    purchase_tickets(
        host,
        payer,
        params.fan,
        params.event_id,
        params.quantity,
        amount,
        ctx.metadata().slot_time(),
        logger,
    )
}

// ---------------------------------------------------------------------------
// Gate and refunds
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanTicketing",
    name = "scanTicket",
    parameter = "ScanTicketParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn scan_ticket(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let params: ScanTicketParams = ctx.parameter_cursor().get()?;
    let (ticket, event) = {
        let ticket = host
            .state()
            .tickets
            .get(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?
            .clone();
        let event = host
            .state()
            .events
            .get(&ticket.event_id)
            .ok_or(CustomContractError::EventNotFound)?
            .clone();
        (ticket, event)
    };
    let registry = host.state().registry;
    let owner = registry_profile_owner(host, registry, event.profile_id)?
        .ok_or(CustomContractError::ProfileNotVerified)?;
    let admin = host.state().admin;
    ensure!(
        sender == owner || sender == admin,
        CustomContractError::NotAuthorized.into()
    );
    ensure!(
        event.status == EventStatus::Active,
        CustomContractError::EventNotActive.into()
    );
    ensure!(
        ticket.status == TicketStatus::Valid,
        CustomContractError::TicketNotValid.into()
    );
    let now = ctx.metadata().slot_time();
    let scan_opens = event
        .starts_at
        .checked_sub(Duration::from_hours(2))
        .unwrap_or(event.starts_at);
    ensure!(now >= scan_opens, CustomContractError::SaleNotOpen.into());
    ensure!(now <= event.ends_at, CustomContractError::SaleClosed.into());
    {
        let mut ticket = host
            .state_mut()
            .tickets
            .get_mut(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?;
        ticket.status = TicketStatus::Scanned;
        ticket.scanned_at = Some(now);
    }
    logger.log(&TicketingEvent::TicketScanned {
        ticket_id: params.ticket_id,
        event_id: ticket.event_id,
        scanned_by: sender,
        scanned_at: now,
    })?;
    Ok(())
}

#[receive(
    contract = "FanTicketing",
    name = "refundTicket",
    parameter = "ScanTicketParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn refund_ticket(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let params: ScanTicketParams = ctx.parameter_cursor().get()?;
    let (ticket, event) = {
        let ticket = host
            .state()
            .tickets
            .get(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?
            .clone();
        let event = host
            .state()
            .events
            .get(&ticket.event_id)
            .ok_or(CustomContractError::EventNotFound)?
            .clone();
        (ticket, event)
    };
    ensure!(
        event.status == EventStatus::Cancelled,
        CustomContractError::EventNotCancelled.into()
    );
    ensure!(
        !event.settled,
        CustomContractError::EventAlreadySettled.into()
    );
    ensure!(
        ticket.status == TicketStatus::Valid,
        CustomContractError::TicketNotValid.into()
    );
    ensure!(
        ticket.owner == Address::Account(sender),
        CustomContractError::NotTicketOwner.into()
    );

    let refund = if ticket.resold {
        let escrow = host
            .state()
            .resale_escrows
            .get(&params.ticket_id)
            .map(|escrow| (*escrow).clone())
            .ok_or(CustomContractError::ListingNotFound)?;
        ensure!(
            escrow.buyer == sender,
            CustomContractError::NotTicketOwner.into()
        );
        host.state_mut().resale_escrows.remove(&params.ticket_id);
        escrow.price
    } else {
        ticket.original_price
    };

    {
        let (state, _) = host.state_and_builder();
        state.burn(&params.ticket_id, &ticket.owner)?;
    }
    {
        let state = host.state_mut();
        let mut stored_ticket = state
            .tickets
            .get_mut(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?;
        stored_ticket.status = TicketStatus::Refunded;
    }
    {
        let state = host.state_mut();
        let mut event = state
            .events
            .get_mut(&ticket.event_id)
            .ok_or(CustomContractError::EventNotFound)?;
        if ticket.resold {
            event.refunded_resale += 1;
        } else {
            event.refunded_primary += 1;
        }
    }
    if refund.micro_ccd() > 0 {
        host.invoke_transfer(&sender, refund)?;
    }
    logger.log(&TicketingEvent::TicketRefunded {
        ticket_id: params.ticket_id,
        event_id: ticket.event_id,
        fan: sender,
        amount: refund,
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Controlled resale
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanTicketing",
    name = "resellTicket",
    parameter = "ResellTicketParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn resell_ticket(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let seller = sender_account(ctx)?;
    let params: ResellTicketParams = ctx.parameter_cursor().get()?;
    let (ticket, event) = {
        let ticket = host
            .state()
            .tickets
            .get(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?
            .clone();
        let event = host
            .state()
            .events
            .get(&ticket.event_id)
            .ok_or(CustomContractError::EventNotFound)?
            .clone();
        (ticket, event)
    };
    ensure!(
        ticket.status == TicketStatus::Valid,
        CustomContractError::TicketNotValid.into()
    );
    ensure!(
        !ticket.resold,
        CustomContractError::TicketNotTransferable.into()
    );
    ensure!(
        ticket.owner == Address::Account(seller),
        CustomContractError::NotTicketOwner.into()
    );
    ensure!(
        event.status == EventStatus::Active,
        CustomContractError::EventNotActive.into()
    );
    ensure!(
        !event.settled,
        CustomContractError::EventAlreadySettled.into()
    );
    ensure!(
        event.resale_allowed,
        CustomContractError::ResaleNotAllowed.into()
    );
    ensure!(
        ctx.metadata().slot_time() < event.starts_at,
        CustomContractError::SaleClosed.into()
    );
    let max_price_micro = (ticket.original_price.micro_ccd() as u128
        * (10_000 + event.resale_cap_bps as u128)
        / 10_000) as u64;
    ensure!(
        params.price.micro_ccd() > 0 && params.price.micro_ccd() <= max_price_micro,
        CustomContractError::ResalePriceTooHigh.into()
    );
    let _ = host.state_mut().listings.insert(
        params.ticket_id,
        Listing {
            seller,
            price: params.price,
        },
    );
    logger.log(&TicketingEvent::TicketListed {
        ticket_id: params.ticket_id,
        seller,
        price: params.price,
    })?;
    Ok(())
}

#[receive(
    contract = "FanTicketing",
    name = "cancelListing",
    parameter = "ScanTicketParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn cancel_listing(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let seller = sender_account(ctx)?;
    let params: ScanTicketParams = ctx.parameter_cursor().get()?;
    let listing = host
        .state()
        .listings
        .get(&params.ticket_id)
        .map(|listing| (*listing).clone())
        .ok_or(CustomContractError::ListingNotFound)?;
    ensure!(
        listing.seller == seller,
        CustomContractError::NotListingSeller.into()
    );
    host.state_mut().listings.remove(&params.ticket_id);
    logger.log(&TicketingEvent::TicketListingCancelled {
        ticket_id: params.ticket_id,
    })?;
    Ok(())
}

#[receive(
    contract = "FanTicketing",
    name = "buyResale",
    parameter = "BuyResaleParams",
    error = "ContractError",
    payable,
    mutable,
    enable_logger
)]
fn buy_resale(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    amount: Amount,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let buyer = sender_account(ctx)?;
    let params: BuyResaleParams = ctx.parameter_cursor().get()?;
    let (listing, ticket, event) = {
        let listing = host
            .state()
            .listings
            .get(&params.ticket_id)
            .ok_or(CustomContractError::ListingNotFound)?
            .clone();
        let ticket = host
            .state()
            .tickets
            .get(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?
            .clone();
        let event = host
            .state()
            .events
            .get(&ticket.event_id)
            .ok_or(CustomContractError::EventNotFound)?
            .clone();
        (listing, ticket, event)
    };
    ensure!(
        ticket.status == TicketStatus::Valid,
        CustomContractError::TicketNotValid.into()
    );
    ensure!(
        !ticket.resold,
        CustomContractError::TicketNotTransferable.into()
    );
    ensure!(
        ticket.owner == Address::Account(listing.seller),
        CustomContractError::ListingNotFound.into()
    );
    ensure!(
        buyer != listing.seller,
        CustomContractError::NotAuthorized.into()
    );
    ensure!(
        event.status == EventStatus::Active,
        CustomContractError::EventNotActive.into()
    );
    ensure!(
        !event.settled,
        CustomContractError::EventAlreadySettled.into()
    );
    ensure!(
        ctx.metadata().slot_time() < event.starts_at,
        CustomContractError::SaleClosed.into()
    );
    ensure!(
        amount.micro_ccd() == listing.price.micro_ccd(),
        CustomContractError::InvalidPayment.into()
    );

    let already = host
        .state()
        .fan_event_count
        .get(&(buyer, ticket.event_id))
        .map(|count| *count)
        .unwrap_or(0);
    ensure!(
        already < event.max_tickets_per_fan as u32,
        CustomContractError::PerFanLimitExceeded.into()
    );
    let (registry, membership) = {
        let state = host.state();
        (state.registry, state.membership)
    };
    ensure!(
        registry_is_verified_profile(host, registry, event.profile_id)?,
        CustomContractError::ProfileNotVerified.into()
    );
    if event.requires_verification {
        ensure!(
            registry_is_verified_fan(host, registry, buyer)?,
            CustomContractError::FanNotVerified.into()
        );
    }
    if event.min_tier > 0 {
        ensure!(
            membership_has_access(host, membership, buyer, event.profile_id, event.min_tier)?,
            CustomContractError::SubscriptionRequired.into()
        );
    }

    {
        let (state, builder) = host.state_and_builder();
        state.transfer(
            &params.ticket_id,
            1.into(),
            &Address::Account(listing.seller),
            &Address::Account(buyer),
            builder,
        )?;
        state.listings.remove(&params.ticket_id);
        let mut stored_ticket = state
            .tickets
            .get_mut(&params.ticket_id)
            .ok_or(CustomContractError::TicketNotFound)?;
        stored_ticket.resold = true;
        let _ = state.resale_escrows.insert(
            params.ticket_id,
            ResaleEscrow {
                seller: listing.seller,
                buyer,
                price: listing.price,
            },
        );
        state
            .event_resales
            .entry(ticket.event_id)
            .or_insert_with(|| builder.new_set())
            .insert(params.ticket_id);
        let _ = state
            .fan_event_count
            .insert((buyer, ticket.event_id), already + 1);
    }
    logger.log(&Cis2Event::<TicketId, TicketAmount>::Transfer(
        TransferEvent {
            token_id: params.ticket_id,
            amount: 1.into(),
            from: Address::Account(listing.seller),
            to: Address::Account(buyer),
        },
    ))?;
    logger.log(&TicketingEvent::TicketResold {
        ticket_id: params.ticket_id,
        event_id: ticket.event_id,
        seller: listing.seller,
        buyer,
        price: listing.price,
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Fees
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanTicketing",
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
    logger.log(&TicketingEvent::FeesWithdrawn { admin, amount })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanTicketing",
    name = "getEvent",
    parameter = "EventId",
    error = "ContractError",
    return_value = "Option<Event>"
)]
fn get_event(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Event>> {
    let event_id: EventId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .events
        .get(&event_id)
        .map(|event| (*event).clone()))
}

#[receive(
    contract = "FanTicketing",
    name = "getTicket",
    parameter = "TicketId",
    error = "ContractError",
    return_value = "Option<Ticket>"
)]
fn get_ticket(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Ticket>> {
    let ticket_id: TicketId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .tickets
        .get(&ticket_id)
        .map(|ticket| (*ticket).clone()))
}

#[receive(
    contract = "FanTicketing",
    name = "getListing",
    parameter = "TicketId",
    error = "ContractError",
    return_value = "Option<Listing>"
)]
fn get_listing(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Listing>> {
    let ticket_id: TicketId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .listings
        .get(&ticket_id)
        .map(|listing| (*listing).clone()))
}

#[receive(
    contract = "FanTicketing",
    name = "getFanEventCount",
    parameter = "GetFanEventCountParams",
    error = "ContractError",
    return_value = "u32"
)]
fn get_fan_event_count(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<u32> {
    let params: GetFanEventCountParams = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .fan_event_count
        .get(&(params.fan, params.event_id))
        .map(|count| *count)
        .unwrap_or(0))
}

#[receive(
    contract = "FanTicketing",
    name = "getPlatformFees",
    return_value = "Amount"
)]
fn get_platform_fees(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<Amount> {
    Ok(host.state().platform_fees)
}

#[receive(
    contract = "FanTicketing",
    name = "getRegistry",
    return_value = "ContractAddress"
)]
fn get_registry(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<ContractAddress> {
    Ok(host.state().registry)
}

#[receive(
    contract = "FanTicketing",
    name = "getMembership",
    return_value = "ContractAddress"
)]
fn get_membership(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<ContractAddress> {
    Ok(host.state().membership)
}

// ---------------------------------------------------------------------------
// CIS-2
// ---------------------------------------------------------------------------

type TransferParameter = TransferParams<TicketId, TicketAmount>;

#[receive(
    contract = "FanTicketing",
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
        let (ticket, event) = {
            let ticket = host
                .state()
                .tickets
                .get(&token_id)
                .ok_or(ContractError::InvalidTokenId)?
                .clone();
            let event = host
                .state()
                .events
                .get(&ticket.event_id)
                .ok_or(CustomContractError::EventNotFound)?
                .clone();
            (ticket, event)
        };
        ensure!(
            ticket.status == TicketStatus::Valid,
            CustomContractError::TicketNotValid.into()
        );
        ensure!(
            !ticket.resold,
            CustomContractError::TicketNotTransferable.into()
        );
        ensure!(
            event.transferable,
            CustomContractError::TicketNotTransferable.into()
        );
        ensure!(
            event.status == EventStatus::Active,
            CustomContractError::EventNotActive.into()
        );
        ensure!(
            !event.settled,
            CustomContractError::EventAlreadySettled.into()
        );
        ensure!(
            ctx.metadata().slot_time() < event.starts_at,
            CustomContractError::SaleClosed.into()
        );
        ensure!(
            host.state().listings.get(&token_id).is_none(),
            CustomContractError::TicketListed.into()
        );
        ensure!(
            from == sender || host.state().is_operator(&sender, &from),
            ContractError::Unauthorized
        );
        let to_address = to.address();
        {
            let (state, builder) = host.state_and_builder();
            state.transfer(&token_id, amount, &from, &to_address, builder)?;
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
    contract = "FanTicketing",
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
        logger.log(&Cis2Event::<TicketId, TicketAmount>::UpdateOperator(
            UpdateOperatorEvent {
                owner: sender,
                operator: param.operator,
                update: param.update,
            },
        ))?;
    }
    Ok(())
}

#[receive(
    contract = "FanTicketing",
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

type ContractBalanceOfQueryParams = BalanceOfQueryParams<TicketId>;
type ContractBalanceOfQueryResponse = BalanceOfQueryResponse<TicketAmount>;

#[receive(
    contract = "FanTicketing",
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

type ContractTokenMetadataQueryParams = TokenMetadataQueryParams<TicketId>;

#[receive(
    contract = "FanTicketing",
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
            host.state().contains_token(&token_id),
            ContractError::InvalidTokenId
        );
        response.push(MetadataUrl {
            url: build_ticket_metadata_url(host, token_id)?,
            hash: None,
        });
    }
    Ok(TokenMetadataQueryResponse::from(response))
}

#[receive(
    contract = "FanTicketing",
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
