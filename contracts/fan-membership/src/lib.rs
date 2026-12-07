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

use concordium_std::*;

pub type ProfileId = u64;
pub type ContractResult<T> = Result<T, ContractError>;

// ---------------------------------------------------------------------------
// State values
// ---------------------------------------------------------------------------

#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct Tier {
    pub price: Amount,
    pub duration_seconds: u64,
    pub benefits_hash: String,
    pub active: bool,
}

#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct Subscription {
    pub tier: u16,
    pub started_at: Timestamp,
    pub expires_at: Timestamp,
    pub auto_renew: bool,
}

#[derive(Serial, DeserialWithState)]
#[concordium(state_parameter = "S")]
pub struct State<S = StateApi> {
    pub registry: ContractAddress,
    pub admin: AccountAddress,
    pub platform_fee_bps: u16,
    pub tiers: StateMap<(ProfileId, u16), Tier, S>,
    pub subscriptions: StateMap<(AccountAddress, ProfileId), Subscription, S>,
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
        active: bool,
    },
    Subscribed {
        fan: AccountAddress,
        profile_id: ProfileId,
        tier: u16,
        expires_at: Timestamp,
        paid: Amount,
    },
    SubscriptionGranted {
        fan: AccountAddress,
        profile_id: ProfileId,
        tier: u16,
        expires_at: Timestamp,
        reference: String,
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
        tiers: state_builder.new_map(),
        subscriptions: state_builder.new_map(),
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
            active: params.active,
        },
    );
    logger.log(&MembershipEvent::TierSet {
        profile_id: params.profile_id,
        tier: params.tier,
        price: params.price,
        duration_seconds: params.duration_seconds,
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

    let (price, duration_seconds, active) = {
        let tier = host
            .state()
            .tiers
            .get(&(params.profile_id, params.tier))
            .ok_or(ContractError::TierNotFound)?;
        (tier.price, tier.duration_seconds, tier.active)
    };
    ensure!(active, ContractError::TierInactive);
    ensure!(amount == price, ContractError::InvalidPayment);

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
        .map(|subscription| subscription.expires_at);
    let expires_at = next_expiry(existing, now, duration_seconds)?;

    let platform_fee_bps = host.state().platform_fee_bps as u128;
    let fee_micro = (amount.micro_ccd() as u128 * platform_fee_bps / 10_000) as u64;
    let payout = Amount::from_micro_ccd(amount.micro_ccd() - fee_micro);
    if payout.micro_ccd() > 0 {
        host.invoke_transfer(&owner, payout)?;
    }

    let _ = host.state_mut().subscriptions.insert(
        (fan, params.profile_id),
        Subscription {
            tier: params.tier,
            started_at: now,
            expires_at,
            auto_renew: params.auto_renew,
        },
    );
    logger.log(&MembershipEvent::Subscribed {
        fan,
        profile_id: params.profile_id,
        tier: params.tier,
        expires_at,
        paid: amount,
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

    let (tier_exists, tier_active) = {
        match host.state().tiers.get(&(params.profile_id, params.tier)) {
            Some(tier) => (true, tier.active),
            None => (false, false),
        }
    };
    ensure!(tier_exists, ContractError::TierNotFound);
    ensure!(tier_active, ContractError::TierInactive);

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
        .map(|subscription| subscription.expires_at);
    let expires_at = next_expiry(existing, now, params.duration_seconds)?;

    let _ = host.state_mut().subscriptions.insert(
        (params.fan, params.profile_id),
        Subscription {
            tier: params.tier,
            started_at: now,
            expires_at,
            auto_renew: false,
        },
    );
    logger.log(&MembershipEvent::SubscriptionGranted {
        fan: params.fan,
        profile_id: params.profile_id,
        tier: params.tier,
        expires_at,
        reference: params.reference,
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
