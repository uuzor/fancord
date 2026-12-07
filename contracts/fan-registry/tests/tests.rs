use concordium_smart_contract_testing::*;
use concordium_std::{Deserial, Serial, Timestamp};
use concordium_std_derive::*;
use fan_registry::*;

const SIGNER: Signer = Signer::with_one_key();
const ACC_INITIAL_BALANCE: Amount = Amount::from_ccd(1_000);

const ADMIN: AccountAddress =
    account_address!("2xBpaHottqhwFZURMZW4uZduQvpxNDSy46iXMYs9kceNGaPpZX");
const ISSUER: AccountAddress =
    account_address!("2xdTv8awN1BjgYEw8W1BVXVtiEwG2b29U8KoZQqJrDuEqddseE");
const CREATOR: AccountAddress =
    account_address!("2wkBET2rRgE8pahuaczxKbmv7ciehqsne57F9gtzf1PVdr2VP3");
const VERIFIER: AccountAddress =
    account_address!("2y57FyMyqAfY7X1SuSWJ5VMt1Z3ZgxbKt9w5mGoTwqA7YcpbXr");
const FAN: AccountAddress = account_address!("2yWkbp92JL9LYVmxgP1QfTDsJs9sMLAWJBYMy8md3SQz5ErzEd");
const OTHER: AccountAddress =
    account_address!("3hWv6hv4nrgPTUgjHehCHx6ifXUoCfWZepKuPykXEBmsgjzni4");

const ADMIN_ADDR: Address = Address::Account(ADMIN);
const ISSUER_ADDR: Address = Address::Account(ISSUER);
const CREATOR_ADDR: Address = Address::Account(CREATOR);
const VERIFIER_ADDR: Address = Address::Account(VERIFIER);
const OTHER_ADDR: Address = Address::Account(OTHER);

fn setup() -> (Chain, ContractInitSuccess) {
    let mut chain = Chain::new();
    for account in [ADMIN, ISSUER, CREATOR, VERIFIER, FAN, OTHER] {
        chain.create_account(Account::new(account, ACC_INITIAL_BALANCE));
    }

    let module = module_load_v1("concordium-out/module.wasm.v1").expect("Module exists");
    let deployment = chain
        .module_deploy_v1(SIGNER, ADMIN, module)
        .expect("Module deploys");

    let init = chain
        .contract_init(
            SIGNER,
            ADMIN,
            Energy::from(100_000),
            InitContractPayload {
                amount: Amount::zero(),
                mod_ref: deployment.module_reference,
                init_name: OwnedContractName::new_unchecked("init_FanRegistry".to_string()),
                param: OwnedParameter::from_serial(&InitParams {
                    admin: Some(ADMIN),
                    verifiers: vec![VERIFIER],
                })
                .expect("Valid init parameter"),
            },
        )
        .expect("Contract initializes");

    (chain, init)
}

fn update(
    chain: &mut Chain,
    contract: ContractAddress,
    sender: AccountAddress,
    sender_addr: Address,
    entrypoint: &str,
    param: impl Serial,
) -> ContractInvokeSuccess {
    chain
        .contract_update(
            SIGNER,
            sender,
            sender_addr,
            Energy::from(100_000),
            UpdateContractPayload {
                amount: Amount::zero(),
                address: contract,
                receive_name: OwnedReceiveName::new_unchecked(format!("FanRegistry.{entrypoint}")),
                message: OwnedParameter::from_serial(&param).expect("Valid parameter"),
            },
        )
        .expect("Update succeeds")
}

fn update_error(
    chain: &mut Chain,
    contract: ContractAddress,
    sender: AccountAddress,
    sender_addr: Address,
    entrypoint: &str,
    param: impl Serial,
) -> ContractError {
    let err = chain
        .contract_update(
            SIGNER,
            sender,
            sender_addr,
            Energy::from(100_000),
            UpdateContractPayload {
                amount: Amount::zero(),
                address: contract,
                receive_name: OwnedReceiveName::new_unchecked(format!("FanRegistry.{entrypoint}")),
                message: OwnedParameter::from_serial(&param).expect("Valid parameter"),
            },
        )
        .expect_err("Update should fail");
    err.parse_return_value()
        .expect("Deserialize contract error")
}

fn view<T: Deserial>(
    chain: &Chain,
    contract: ContractAddress,
    entrypoint: &str,
    param: impl Serial,
) -> T {
    let result = chain
        .contract_invoke(
            ADMIN,
            ADMIN_ADDR,
            Energy::from(100_000),
            UpdateContractPayload {
                amount: Amount::zero(),
                address: contract,
                receive_name: OwnedReceiveName::new_unchecked(format!("FanRegistry.{entrypoint}")),
                message: OwnedParameter::from_serial(&param).expect("Valid parameter"),
            },
        )
        .expect("View succeeds");
    result.parse_return_value().expect("Deserialize view")
}

fn view_no_param<T: Deserial>(chain: &Chain, contract: ContractAddress, entrypoint: &str) -> T {
    let result = chain
        .contract_invoke(
            ADMIN,
            ADMIN_ADDR,
            Energy::from(100_000),
            UpdateContractPayload {
                amount: Amount::zero(),
                address: contract,
                receive_name: OwnedReceiveName::new_unchecked(format!("FanRegistry.{entrypoint}")),
                message: OwnedParameter::empty(),
            },
        )
        .expect("View succeeds");
    result.parse_return_value().expect("Deserialize view")
}

fn apply_and_approve_issuer(chain: &mut Chain, contract: ContractAddress) {
    update(
        chain,
        contract,
        ISSUER,
        ISSUER_ADDR,
        "applyIssuer",
        ApplyIssuerParams {
            name: "Example League".to_string(),
            metadata_url: "https://example.com/issuer.json".to_string(),
        },
    );
    update(chain, contract, ADMIN, ADMIN_ADDR, "approveIssuer", ISSUER);
}

fn create_and_attest_profile(chain: &mut Chain, contract: ContractAddress) -> ProfileId {
    apply_and_approve_issuer(chain, contract);
    update(
        chain,
        contract,
        ISSUER,
        ISSUER_ADDR,
        "approveCreator",
        ApproveCreatorParams { creator: CREATOR },
    );
    update(
        chain,
        contract,
        CREATOR,
        CREATOR_ADDR,
        "createProfile",
        CreateProfileParams {
            issuer: ISSUER,
            name: "Example FC".to_string(),
            kind: ProfileKind::Club,
            metadata_url: "https://example.com/club.json".to_string(),
        },
    );
    update(
        chain,
        contract,
        ISSUER,
        ISSUER_ADDR,
        "attestProfile",
        AttestProfileParams {
            profile_id: 1,
            expires_at: None,
        },
    );
    1
}

#[test]
fn test_init() {
    let (chain, init) = setup();
    let admin: AccountAddress = view_no_param(&chain, init.contract_address, "getAdmin");
    assert_eq!(admin, ADMIN);
    let count: u64 = view_no_param(&chain, init.contract_address, "getProfileCount");
    assert_eq!(count, 0);
    let verified: bool = view(&chain, init.contract_address, "isVerifiedFan", FAN);
    assert!(!verified);
}

#[test]
fn test_issuer_application_and_approval() {
    let (mut chain, init) = setup();

    let update_success = update(
        &mut chain,
        init.contract_address,
        ISSUER,
        ISSUER_ADDR,
        "applyIssuer",
        ApplyIssuerParams {
            name: "Example League".to_string(),
            metadata_url: "https://example.com/issuer.json".to_string(),
        },
    );

    let events: Vec<RegistryEvent> = update_success
        .events()
        .flat_map(|(_addr, events)| {
            events
                .iter()
                .map(|event| event.parse().expect("Deserialize event"))
        })
        .collect();
    assert_eq!(
        events,
        [RegistryEvent::IssuerApplied {
            issuer: ISSUER,
            name: "Example League".to_string(),
        }]
    );

    let issuer: Option<Issuer> = view(&chain, init.contract_address, "getIssuer", ISSUER);
    assert_eq!(issuer.expect("Issuer exists").status, IssuerStatus::Pending);

    let error = update_error(
        &mut chain,
        init.contract_address,
        OTHER,
        OTHER_ADDR,
        "approveIssuer",
        ISSUER,
    );
    assert_eq!(error, ContractError::NotAdmin);

    update(
        &mut chain,
        init.contract_address,
        ADMIN,
        ADMIN_ADDR,
        "approveIssuer",
        ISSUER,
    );
    let issuer: Option<Issuer> = view(&chain, init.contract_address, "getIssuer", ISSUER);
    assert_eq!(issuer.expect("Issuer exists").status, IssuerStatus::Active);
}

#[test]
fn test_profile_creation_and_attestation() {
    let (mut chain, init) = setup();
    let profile_id = create_and_attest_profile(&mut chain, init.contract_address);

    let profile: Option<Profile> = view(&chain, init.contract_address, "getProfile", profile_id);
    let profile = profile.expect("Profile exists");
    assert_eq!(profile.owner, CREATOR);
    assert_eq!(profile.issuer, ISSUER);
    assert_eq!(profile.status, ProfileStatus::Active);

    let by_owner: Option<ProfileId> =
        view(&chain, init.contract_address, "getProfileByOwner", CREATOR);
    assert_eq!(by_owner, Some(profile_id));

    let owner: Option<AccountAddress> =
        view(&chain, init.contract_address, "getProfileOwner", profile_id);
    assert_eq!(owner, Some(CREATOR));

    let verified: bool = view(
        &chain,
        init.contract_address,
        "isVerifiedProfile",
        profile_id,
    );
    assert!(verified);

    let count: u64 = view_no_param(&chain, init.contract_address, "getProfileCount");
    assert_eq!(count, 1);
}

#[test]
fn test_unapproved_creator_cannot_create_profile() {
    let (mut chain, init) = setup();
    apply_and_approve_issuer(&mut chain, init.contract_address);

    let error = update_error(
        &mut chain,
        init.contract_address,
        CREATOR,
        CREATOR_ADDR,
        "createProfile",
        CreateProfileParams {
            issuer: ISSUER,
            name: "Example FC".to_string(),
            kind: ProfileKind::Club,
            metadata_url: "https://example.com/club.json".to_string(),
        },
    );
    assert_eq!(error, ContractError::CreatorNotApproved);
}

#[test]
fn test_duplicate_profile_rejected() {
    let (mut chain, init) = setup();
    create_and_attest_profile(&mut chain, init.contract_address);

    let error = update_error(
        &mut chain,
        init.contract_address,
        CREATOR,
        CREATOR_ADDR,
        "createProfile",
        CreateProfileParams {
            issuer: ISSUER,
            name: "Second FC".to_string(),
            kind: ProfileKind::Club,
            metadata_url: "https://example.com/second.json".to_string(),
        },
    );
    assert_eq!(error, ContractError::ProfileAlreadyExists);
}

#[test]
fn test_issuer_revocation_cascades_to_profile() {
    let (mut chain, init) = setup();
    let profile_id = create_and_attest_profile(&mut chain, init.contract_address);

    update(
        &mut chain,
        init.contract_address,
        ADMIN,
        ADMIN_ADDR,
        "revokeIssuer",
        ISSUER,
    );

    let verified: bool = view(
        &chain,
        init.contract_address,
        "isVerifiedProfile",
        profile_id,
    );
    assert!(!verified);

    let issuer: Option<Issuer> = view(&chain, init.contract_address, "getIssuer", ISSUER);
    assert_eq!(issuer.expect("Issuer exists").status, IssuerStatus::Revoked);
}

#[test]
fn test_creator_revocation_cascades_to_profile() {
    let (mut chain, init) = setup();
    let profile_id = create_and_attest_profile(&mut chain, init.contract_address);

    update(
        &mut chain,
        init.contract_address,
        ISSUER,
        ISSUER_ADDR,
        "revokeCreator",
        ApproveCreatorParams { creator: CREATOR },
    );

    let verified: bool = view(
        &chain,
        init.contract_address,
        "isVerifiedProfile",
        profile_id,
    );
    assert!(!verified);
}

#[test]
fn test_fan_verification_and_expiry() {
    let (mut chain, init) = setup();

    update(
        &mut chain,
        init.contract_address,
        VERIFIER,
        VERIFIER_ADDR,
        "recordFanVerification",
        RecordFanVerificationParams {
            fan: FAN,
            expires_at: Timestamp::from_timestamp_millis(1_000),
        },
    );

    let verified: bool = view(&chain, init.contract_address, "isVerifiedFan", FAN);
    assert!(verified);

    chain
        .tick_block_time(Duration::from_millis(1_001))
        .expect("Time advances");

    let verified: bool = view(&chain, init.contract_address, "isVerifiedFan", FAN);
    assert!(!verified);
}

#[test]
fn test_non_verifier_cannot_verify_fan() {
    let (mut chain, init) = setup();

    let error = update_error(
        &mut chain,
        init.contract_address,
        OTHER,
        OTHER_ADDR,
        "recordFanVerification",
        RecordFanVerificationParams {
            fan: FAN,
            expires_at: Timestamp::from_timestamp_millis(1_000),
        },
    );
    assert_eq!(error, ContractError::NotVerifier);
}

#[test]
fn test_attestation_requires_profile_issuer() {
    let (mut chain, init) = setup();
    apply_and_approve_issuer(&mut chain, init.contract_address);
    update(
        &mut chain,
        init.contract_address,
        ISSUER,
        ISSUER_ADDR,
        "approveCreator",
        ApproveCreatorParams { creator: CREATOR },
    );
    update(
        &mut chain,
        init.contract_address,
        CREATOR,
        CREATOR_ADDR,
        "createProfile",
        CreateProfileParams {
            issuer: ISSUER,
            name: "Example FC".to_string(),
            kind: ProfileKind::Club,
            metadata_url: "https://example.com/club.json".to_string(),
        },
    );

    let error = update_error(
        &mut chain,
        init.contract_address,
        OTHER,
        OTHER_ADDR,
        "attestProfile",
        AttestProfileParams {
            profile_id: 1,
            expires_at: None,
        },
    );
    assert_eq!(error, ContractError::NotProfileIssuer);
}

#[test]
fn test_verifier_management_is_admin_only() {
    let (mut chain, init) = setup();

    let error = update_error(
        &mut chain,
        init.contract_address,
        OTHER,
        OTHER_ADDR,
        "addVerifier",
        OTHER,
    );
    assert_eq!(error, ContractError::NotAdmin);

    update(
        &mut chain,
        init.contract_address,
        ADMIN,
        ADMIN_ADDR,
        "addVerifier",
        OTHER,
    );
    update(
        &mut chain,
        init.contract_address,
        OTHER,
        OTHER_ADDR,
        "recordFanVerification",
        RecordFanVerificationParams {
            fan: FAN,
            expires_at: Timestamp::from_timestamp_millis(1_000),
        },
    );
    let verified: bool = view(&chain, init.contract_address, "isVerifiedFan", FAN);
    assert!(verified);

    update(
        &mut chain,
        init.contract_address,
        ADMIN,
        ADMIN_ADDR,
        "removeVerifier",
        OTHER,
    );
    let verified: bool = view(&chain, init.contract_address, "isVerifiedFan", FAN);
    assert!(
        !verified,
        "Removing a verifier must invalidate its attestations"
    );
}
