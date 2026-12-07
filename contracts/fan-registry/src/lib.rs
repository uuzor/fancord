//! FanRegistry
//!
//! The trust root for a fan network on Concordium.
//!
//! Role hierarchy:
//!   Admin -> approves issuers.
//!   Issuer -> approves creators/clubs.
//!   Creator/Club -> creates a profile, memberships, events, and drops.
//!   Fan -> gets a Concordium ID verification record.
//!
//! The contract deliberately keeps identity and entitlement separate. It records
//! that a fan is verified, but it does not decide which subscription tier they
//! hold. That belongs to the membership contract.

#![no_std]

use concordium_std::*;

pub type ProfileId = u64;
pub type ContractResult<T> = Result<T, ContractError>;

// ---------------------------------------------------------------------------
// Enums and state values
// ---------------------------------------------------------------------------

#[derive(Serial, Deserial, SchemaType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum IssuerStatus {
    Pending,
    Active,
    Revoked,
}

#[derive(Serialize, SchemaType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum ProfileKind {
    Club,
    Creator,
    Artist,
}

#[derive(Serial, Deserial, SchemaType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum ProfileStatus {
    Pending,
    Active,
    Revoked,
}

/// An organisation that has applied to approve clubs/creators.
#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct Issuer {
    pub name: String,
    pub metadata_url: String,
    pub status: IssuerStatus,
    pub applied_at: Timestamp,
    pub approved_at: Option<Timestamp>,
}

/// An issuer's approval of a creator/club account.
#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct CreatorApproval {
    pub approved_at: Timestamp,
    pub revoked: bool,
}

/// A club/creator profile owned by an account and sponsored by an issuer.
#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct Profile {
    pub id: ProfileId,
    pub owner: AccountAddress,
    pub issuer: AccountAddress,
    pub name: String,
    pub kind: ProfileKind,
    pub metadata_url: String,
    pub status: ProfileStatus,
    pub created_at: Timestamp,
    pub attested_at: Option<Timestamp>,
    pub attestation_expiry: Option<Timestamp>,
}

/// A verifier's record that a fan passed a Concordium ID proof.
#[derive(Serial, Deserial, SchemaType, Clone, Debug, PartialEq, Eq)]
pub struct FanVerification {
    pub verifier: AccountAddress,
    pub verified_at: Timestamp,
    pub expires_at: Timestamp,
    pub revoked: bool,
}

// ---------------------------------------------------------------------------
// Contract state
// ---------------------------------------------------------------------------

#[derive(Serial, DeserialWithState)]
#[concordium(state_parameter = "S")]
pub struct State<S = StateApi> {
    pub admin: AccountAddress,
    pub verifiers: StateSet<AccountAddress, S>,
    pub issuers: StateMap<AccountAddress, Issuer, S>,
    /// Keyed by (issuer, creator). A creator may be approved by more than one
    /// issuer; the profile records which issuer sponsored it.
    pub creator_approvals: StateMap<(AccountAddress, AccountAddress), CreatorApproval, S>,
    pub profiles: StateMap<ProfileId, Profile, S>,
    /// One profile per owner in the first version.
    pub profile_by_owner: StateMap<AccountAddress, ProfileId, S>,
    pub fan_verifications: StateMap<AccountAddress, FanVerification, S>,
    pub next_profile_id: ProfileId,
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
    NotIssuer,
    IssuerNotActive,
    IssuerNotFound,
    IssuerAlreadyExists,
    IssuerAlreadyActive,
    IssuerAlreadyRevoked,
    NotVerifier,
    CreatorAlreadyApproved,
    CreatorNotApproved,
    ProfileAlreadyExists,
    ProfileNotFound,
    NotProfileOwner,
    NotProfileIssuer,
    ProfileAlreadyActive,
    ProfileAlreadyRevoked,
    FanNotVerified,
    InvalidExpiry,
}

impl From<LogError> for ContractError {
    fn from(le: LogError) -> Self {
        match le {
            LogError::Full => Self::LogFull,
            LogError::Malformed => Self::LogMalformed,
        }
    }
}

// ---------------------------------------------------------------------------
// Parameters
// ---------------------------------------------------------------------------

#[derive(Serialize, SchemaType)]
pub struct InitParams {
    pub admin: Option<AccountAddress>,
    pub verifiers: Vec<AccountAddress>,
}

#[derive(Serialize, SchemaType)]
pub struct ApplyIssuerParams {
    pub name: String,
    pub metadata_url: String,
}

#[derive(Serialize, SchemaType)]
pub struct ApproveCreatorParams {
    pub creator: AccountAddress,
}

#[derive(Serialize, SchemaType)]
pub struct CreateProfileParams {
    pub issuer: AccountAddress,
    pub name: String,
    pub kind: ProfileKind,
    pub metadata_url: String,
}

#[derive(Serialize, SchemaType)]
pub struct UpdateProfileParams {
    pub name: String,
    pub metadata_url: String,
}

#[derive(Serialize, SchemaType)]
pub struct AttestProfileParams {
    pub profile_id: ProfileId,
    pub expires_at: Option<Timestamp>,
}

#[derive(Serialize, SchemaType)]
pub struct RecordFanVerificationParams {
    pub fan: AccountAddress,
    pub expires_at: Timestamp,
}

#[derive(Serialize, SchemaType)]
pub struct IsApprovedCreatorParams {
    pub issuer: AccountAddress,
    pub creator: AccountAddress,
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[derive(Serialize, SchemaType, Debug, PartialEq, Eq)]
pub enum RegistryEvent {
    IssuerApplied {
        issuer: AccountAddress,
        name: String,
    },
    IssuerApproved {
        issuer: AccountAddress,
    },
    IssuerRevoked {
        issuer: AccountAddress,
    },
    VerifierAdded {
        verifier: AccountAddress,
    },
    VerifierRemoved {
        verifier: AccountAddress,
    },
    CreatorApproved {
        issuer: AccountAddress,
        creator: AccountAddress,
    },
    CreatorRevoked {
        issuer: AccountAddress,
        creator: AccountAddress,
    },
    ProfileCreated {
        profile_id: ProfileId,
        owner: AccountAddress,
        issuer: AccountAddress,
    },
    ProfileUpdated {
        profile_id: ProfileId,
    },
    ProfileAttested {
        profile_id: ProfileId,
        expires_at: Option<Timestamp>,
    },
    ProfileRevoked {
        profile_id: ProfileId,
    },
    FanVerified {
        fan: AccountAddress,
        verifier: AccountAddress,
        expires_at: Timestamp,
    },
    FanVerificationRevoked {
        fan: AccountAddress,
        revoked_by: AccountAddress,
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

fn ensure_active_issuer<S: HasStateApi>(
    ctx: &impl HasReceiveContext,
    state: &State<S>,
) -> ContractResult<AccountAddress> {
    let sender = sender_account(ctx)?;
    let issuer = state.issuers.get(&sender).ok_or(ContractError::NotIssuer)?;
    ensure!(
        issuer.status == IssuerStatus::Active,
        ContractError::IssuerNotActive
    );
    Ok(sender)
}

fn ensure_verifier<S: HasStateApi>(
    ctx: &impl HasReceiveContext,
    state: &State<S>,
) -> ContractResult<AccountAddress> {
    let sender = sender_account(ctx)?;
    ensure!(
        state.verifiers.contains(&sender),
        ContractError::NotVerifier
    );
    Ok(sender)
}

fn profile_is_active<S: HasStateApi>(
    state: &State<S>,
    profile_id: ProfileId,
    now: Timestamp,
) -> bool {
    let profile = match state.profiles.get(&profile_id) {
        Some(profile) => profile,
        None => return false,
    };
    if profile.status != ProfileStatus::Active {
        return false;
    }
    if let Some(expiry) = profile.attestation_expiry {
        if expiry <= now {
            return false;
        }
    }
    let issuer = match state.issuers.get(&profile.issuer) {
        Some(issuer) => issuer,
        None => return false,
    };
    if issuer.status != IssuerStatus::Active {
        return false;
    }
    let approval = match state
        .creator_approvals
        .get(&(profile.issuer, profile.owner))
    {
        Some(approval) => approval,
        None => return false,
    };
    !approval.revoked
}

fn fan_is_verified<S: HasStateApi>(state: &State<S>, fan: AccountAddress, now: Timestamp) -> bool {
    match state.fan_verifications.get(&fan) {
        Some(verification) => {
            state.verifiers.contains(&verification.verifier)
                && !verification.revoked
                && verification.expires_at > now
        }
        None => false,
    }
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

#[init(
    contract = "FanRegistry",
    parameter = "InitParams",
    event = "RegistryEvent"
)]
fn init(ctx: &InitContext, state_builder: &mut StateBuilder) -> InitResult<State> {
    let params: InitParams = ctx.parameter_cursor().get()?;
    let admin = params.admin.unwrap_or_else(|| ctx.init_origin());
    let mut verifiers = state_builder.new_set();
    for verifier in params.verifiers {
        verifiers.insert(verifier);
    }
    Ok(State {
        admin,
        verifiers,
        issuers: state_builder.new_map(),
        creator_approvals: state_builder.new_map(),
        profiles: state_builder.new_map(),
        profile_by_owner: state_builder.new_map(),
        fan_verifications: state_builder.new_map(),
        next_profile_id: 1,
    })
}

// ---------------------------------------------------------------------------
// Issuer lifecycle
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanRegistry",
    name = "applyIssuer",
    parameter = "ApplyIssuerParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn apply_issuer(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    ensure!(
        host.state().issuers.get(&sender).is_none(),
        ContractError::IssuerAlreadyExists
    );
    let params: ApplyIssuerParams = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    let _ = host.state_mut().issuers.insert(
        sender,
        Issuer {
            name: params.name.clone(),
            metadata_url: params.metadata_url,
            status: IssuerStatus::Pending,
            applied_at: now,
            approved_at: None,
        },
    );
    logger.log(&RegistryEvent::IssuerApplied {
        issuer: sender,
        name: params.name,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "approveIssuer",
    parameter = "AccountAddress",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn approve_issuer(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    ensure_admin(ctx, host.state())?;
    let issuer_address: AccountAddress = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    {
        let mut issuer = host
            .state_mut()
            .issuers
            .get_mut(&issuer_address)
            .ok_or(ContractError::IssuerNotFound)?;
        ensure!(
            issuer.status != IssuerStatus::Active,
            ContractError::IssuerAlreadyActive
        );
        issuer.status = IssuerStatus::Active;
        issuer.approved_at = Some(now);
    }
    logger.log(&RegistryEvent::IssuerApproved {
        issuer: issuer_address,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "revokeIssuer",
    parameter = "AccountAddress",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn revoke_issuer(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    ensure_admin(ctx, host.state())?;
    let issuer_address: AccountAddress = ctx.parameter_cursor().get()?;
    {
        let mut issuer = host
            .state_mut()
            .issuers
            .get_mut(&issuer_address)
            .ok_or(ContractError::IssuerNotFound)?;
        ensure!(
            issuer.status != IssuerStatus::Revoked,
            ContractError::IssuerAlreadyRevoked
        );
        issuer.status = IssuerStatus::Revoked;
    }
    logger.log(&RegistryEvent::IssuerRevoked {
        issuer: issuer_address,
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Verifier management
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanRegistry",
    name = "addVerifier",
    parameter = "AccountAddress",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn add_verifier(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    ensure_admin(ctx, host.state())?;
    let verifier: AccountAddress = ctx.parameter_cursor().get()?;
    host.state_mut().verifiers.insert(verifier);
    logger.log(&RegistryEvent::VerifierAdded { verifier })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "removeVerifier",
    parameter = "AccountAddress",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn remove_verifier(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    ensure_admin(ctx, host.state())?;
    let verifier: AccountAddress = ctx.parameter_cursor().get()?;
    host.state_mut().verifiers.remove(&verifier);
    logger.log(&RegistryEvent::VerifierRemoved { verifier })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Creator and profile lifecycle
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanRegistry",
    name = "approveCreator",
    parameter = "ApproveCreatorParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn approve_creator(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let issuer = ensure_active_issuer(ctx, host.state())?;
    let params: ApproveCreatorParams = ctx.parameter_cursor().get()?;
    let key = (issuer, params.creator);
    let existing = host.state().creator_approvals.get(&key).map(|a| a.revoked);
    ensure!(
        existing != Some(false),
        ContractError::CreatorAlreadyApproved
    );
    let now = ctx.metadata().slot_time();
    let _ = host.state_mut().creator_approvals.insert(
        key,
        CreatorApproval {
            approved_at: now,
            revoked: false,
        },
    );
    logger.log(&RegistryEvent::CreatorApproved {
        issuer,
        creator: params.creator,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "revokeCreator",
    parameter = "ApproveCreatorParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn revoke_creator(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let issuer = ensure_active_issuer(ctx, host.state())?;
    let params: ApproveCreatorParams = ctx.parameter_cursor().get()?;
    {
        let mut approval = host
            .state_mut()
            .creator_approvals
            .get_mut(&(issuer, params.creator))
            .ok_or(ContractError::CreatorNotApproved)?;
        approval.revoked = true;
    }
    logger.log(&RegistryEvent::CreatorRevoked {
        issuer,
        creator: params.creator,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "createProfile",
    parameter = "CreateProfileParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn create_profile(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let owner = sender_account(ctx)?;
    ensure!(
        host.state().profile_by_owner.get(&owner).is_none(),
        ContractError::ProfileAlreadyExists
    );
    let params: CreateProfileParams = ctx.parameter_cursor().get()?;

    let approval_ok = host
        .state()
        .creator_approvals
        .get(&(params.issuer, owner))
        .map(|approval| !approval.revoked)
        .unwrap_or(false);
    ensure!(approval_ok, ContractError::CreatorNotApproved);

    let issuer_active = host
        .state()
        .issuers
        .get(&params.issuer)
        .map(|issuer| issuer.status == IssuerStatus::Active)
        .unwrap_or(false);
    ensure!(issuer_active, ContractError::IssuerNotActive);

    let profile_id = host.state().next_profile_id;
    let now = ctx.metadata().slot_time();
    let _ = host.state_mut().profiles.insert(
        profile_id,
        Profile {
            id: profile_id,
            owner,
            issuer: params.issuer,
            name: params.name,
            kind: params.kind,
            metadata_url: params.metadata_url,
            status: ProfileStatus::Pending,
            created_at: now,
            attested_at: None,
            attestation_expiry: None,
        },
    );
    let _ = host.state_mut().profile_by_owner.insert(owner, profile_id);
    host.state_mut().next_profile_id = profile_id + 1;

    logger.log(&RegistryEvent::ProfileCreated {
        profile_id,
        owner,
        issuer: params.issuer,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "updateProfile",
    parameter = "UpdateProfileParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn update_profile(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let owner = sender_account(ctx)?;
    let profile_id = *host
        .state()
        .profile_by_owner
        .get(&owner)
        .ok_or(ContractError::ProfileNotFound)?;
    let params: UpdateProfileParams = ctx.parameter_cursor().get()?;
    {
        let mut profile = host
            .state_mut()
            .profiles
            .get_mut(&profile_id)
            .ok_or(ContractError::ProfileNotFound)?;
        ensure!(profile.owner == owner, ContractError::NotProfileOwner);
        profile.name = params.name;
        profile.metadata_url = params.metadata_url;
    }
    logger.log(&RegistryEvent::ProfileUpdated { profile_id })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "attestProfile",
    parameter = "AttestProfileParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn attest_profile(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let params: AttestProfileParams = ctx.parameter_cursor().get()?;
    let profile_issuer = host
        .state()
        .profiles
        .get(&params.profile_id)
        .map(|profile| profile.issuer)
        .ok_or(ContractError::ProfileNotFound)?;
    let admin = host.state().admin;
    ensure!(
        sender == profile_issuer || sender == admin,
        ContractError::NotProfileIssuer
    );
    let issuer_active = host
        .state()
        .issuers
        .get(&profile_issuer)
        .map(|issuer| issuer.status == IssuerStatus::Active)
        .unwrap_or(false);
    ensure!(issuer_active, ContractError::IssuerNotActive);
    let now = ctx.metadata().slot_time();
    {
        let mut profile = host
            .state_mut()
            .profiles
            .get_mut(&params.profile_id)
            .ok_or(ContractError::ProfileNotFound)?;
        ensure!(
            profile.status != ProfileStatus::Active,
            ContractError::ProfileAlreadyActive
        );
        profile.status = ProfileStatus::Active;
        profile.attested_at = Some(now);
        profile.attestation_expiry = params.expires_at;
    }
    logger.log(&RegistryEvent::ProfileAttested {
        profile_id: params.profile_id,
        expires_at: params.expires_at,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "revokeProfile",
    parameter = "ProfileId",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn revoke_profile(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let profile_id: ProfileId = ctx.parameter_cursor().get()?;
    let profile_issuer = host
        .state()
        .profiles
        .get(&profile_id)
        .map(|profile| profile.issuer)
        .ok_or(ContractError::ProfileNotFound)?;
    let admin = host.state().admin;
    ensure!(
        sender == profile_issuer || sender == admin,
        ContractError::NotProfileIssuer
    );
    {
        let mut profile = host
            .state_mut()
            .profiles
            .get_mut(&profile_id)
            .ok_or(ContractError::ProfileNotFound)?;
        ensure!(
            profile.status != ProfileStatus::Revoked,
            ContractError::ProfileAlreadyRevoked
        );
        profile.status = ProfileStatus::Revoked;
    }
    logger.log(&RegistryEvent::ProfileRevoked { profile_id })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Fan verification
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanRegistry",
    name = "recordFanVerification",
    parameter = "RecordFanVerificationParams",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn record_fan_verification(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let verifier = ensure_verifier(ctx, host.state())?;
    let params: RecordFanVerificationParams = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    ensure!(params.expires_at > now, ContractError::InvalidExpiry);
    let _ = host.state_mut().fan_verifications.insert(
        params.fan,
        FanVerification {
            verifier,
            verified_at: now,
            expires_at: params.expires_at,
            revoked: false,
        },
    );
    logger.log(&RegistryEvent::FanVerified {
        fan: params.fan,
        verifier,
        expires_at: params.expires_at,
    })?;
    Ok(())
}

#[receive(
    contract = "FanRegistry",
    name = "revokeFanVerification",
    parameter = "AccountAddress",
    error = "ContractError",
    mutable,
    enable_logger
)]
fn revoke_fan_verification(
    ctx: &ReceiveContext,
    host: &mut Host<State>,
    logger: &mut impl HasLogger,
) -> ContractResult<()> {
    let sender = sender_account(ctx)?;
    let fan: AccountAddress = ctx.parameter_cursor().get()?;
    let admin = host.state().admin;
    ensure!(
        sender == admin || host.state().verifiers.contains(&sender),
        ContractError::NotVerifier
    );
    {
        let mut verification = host
            .state_mut()
            .fan_verifications
            .get_mut(&fan)
            .ok_or(ContractError::FanNotVerified)?;
        verification.revoked = true;
    }
    logger.log(&RegistryEvent::FanVerificationRevoked {
        fan,
        revoked_by: sender,
    })?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

#[receive(
    contract = "FanRegistry",
    name = "getIssuer",
    parameter = "AccountAddress",
    error = "ContractError",
    return_value = "Option<Issuer>"
)]
fn get_issuer(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Issuer>> {
    let issuer: AccountAddress = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .issuers
        .get(&issuer)
        .map(|value| (*value).clone()))
}

#[receive(
    contract = "FanRegistry",
    name = "getProfile",
    parameter = "ProfileId",
    error = "ContractError",
    return_value = "Option<Profile>"
)]
fn get_profile(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<Option<Profile>> {
    let profile_id: ProfileId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .profiles
        .get(&profile_id)
        .map(|value| (*value).clone()))
}

#[receive(
    contract = "FanRegistry",
    name = "getProfileByOwner",
    parameter = "AccountAddress",
    error = "ContractError",
    return_value = "Option<ProfileId>"
)]
fn get_profile_by_owner(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<Option<ProfileId>> {
    let owner: AccountAddress = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .profile_by_owner
        .get(&owner)
        .map(|value| *value))
}

#[receive(
    contract = "FanRegistry",
    name = "getProfileOwner",
    parameter = "ProfileId",
    error = "ContractError",
    return_value = "Option<AccountAddress>"
)]
fn get_profile_owner(
    ctx: &ReceiveContext,
    host: &Host<State>,
) -> ContractResult<Option<AccountAddress>> {
    let profile_id: ProfileId = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .profiles
        .get(&profile_id)
        .map(|profile| profile.owner))
}

#[receive(
    contract = "FanRegistry",
    name = "isVerifiedProfile",
    parameter = "ProfileId",
    error = "ContractError",
    return_value = "bool"
)]
fn is_verified_profile(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<bool> {
    let profile_id: ProfileId = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    Ok(profile_is_active(host.state(), profile_id, now))
}

#[receive(
    contract = "FanRegistry",
    name = "isVerifiedFan",
    parameter = "AccountAddress",
    error = "ContractError",
    return_value = "bool"
)]
fn is_verified_fan(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<bool> {
    let fan: AccountAddress = ctx.parameter_cursor().get()?;
    let now = ctx.metadata().slot_time();
    Ok(fan_is_verified(host.state(), fan, now))
}

#[receive(
    contract = "FanRegistry",
    name = "isApprovedCreator",
    parameter = "IsApprovedCreatorParams",
    error = "ContractError",
    return_value = "bool"
)]
fn is_approved_creator(ctx: &ReceiveContext, host: &Host<State>) -> ContractResult<bool> {
    let params: IsApprovedCreatorParams = ctx.parameter_cursor().get()?;
    Ok(host
        .state()
        .creator_approvals
        .get(&(params.issuer, params.creator))
        .map(|approval| !approval.revoked)
        .unwrap_or(false))
}

#[receive(
    contract = "FanRegistry",
    name = "getAdmin",
    return_value = "AccountAddress"
)]
fn get_admin(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<AccountAddress> {
    Ok(host.state().admin)
}

#[receive(
    contract = "FanRegistry",
    name = "getProfileCount",
    return_value = "u64"
)]
fn get_profile_count(_ctx: &ReceiveContext, host: &Host<State>) -> ReceiveResult<u64> {
    Ok(host.state().next_profile_id.saturating_sub(1))
}
