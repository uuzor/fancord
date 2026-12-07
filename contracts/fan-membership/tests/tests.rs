use concordium_smart_contract_testing::*;
use concordium_std::{Deserial, Duration, Serial, Timestamp};
use concordium_std_derive::*;
use fan_membership::*;
use fan_registry::{
    ApplyIssuerParams, ApproveCreatorParams, AttestProfileParams, CreateProfileParams,
    InitParams as RegistryInitParams, ProfileKind,
};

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
const FAN_ADDR: Address = Address::Account(FAN);
const OTHER_ADDR: Address = Address::Account(OTHER);

const REGISTRY_CONTRACT: &str = "FanRegistry";
const MEMBERSHIP_CONTRACT: &str = "FanMembership";

fn setup() -> (Chain, ContractAddress, ContractAddress) {
    let mut chain = Chain::new();
    for account in [ADMIN, ISSUER, CREATOR, VERIFIER, FAN, OTHER] {
        chain.create_account(Account::new(account, ACC_INITIAL_BALANCE));
    }

    let registry_module =
        module_load_v1("../fan-registry/concordium-out/module.wasm.v1").expect("Registry module");
    let registry_deployment = chain
        .module_deploy_v1(SIGNER, ADMIN, registry_module)
        .expect("Registry deploys");
    let registry_init = chain
        .contract_init(
            SIGNER,
            ADMIN,
            Energy::from(100_000),
            InitContractPayload {
                amount: Amount::zero(),
                mod_ref: registry_deployment.module_reference,
                init_name: OwnedContractName::new_unchecked("init_FanRegistry".to_string()),
                param: OwnedParameter::from_serial(&RegistryInitParams {
                    admin: Some(ADMIN),
                    verifiers: vec![VERIFIER],
                })
                .expect("Valid registry init"),
            },
        )
        .expect("Registry initializes");

    let membership_module =
        module_load_v1("concordium-out/module.wasm.v1").expect("Membership module");
    let membership_deployment = chain
        .module_deploy_v1(SIGNER, ADMIN, membership_module)
        .expect("Membership deploys");
    let membership_init = chain
        .contract_init(
            SIGNER,
            ADMIN,
            Energy::from(100_000),
            InitContractPayload {
                amount: Amount::zero(),
                mod_ref: membership_deployment.module_reference,
                init_name: OwnedContractName::new_unchecked("init_FanMembership".to_string()),
                param: OwnedParameter::from_serial(&InitParams {
                    registry: registry_init.contract_address,
                    admin: Some(ADMIN),
                    platform_fee_bps: 500,
                })
                .expect("Valid membership init"),
            },
        )
        .expect("Membership initializes");

    (
        chain,
        registry_init.contract_address,
        membership_init.contract_address,
    )
}

#[allow(clippy::too_many_arguments)]
fn update(
    chain: &mut Chain,
    contract: ContractAddress,
    contract_name: &str,
    sender: AccountAddress,
    sender_addr: Address,
    entrypoint: &str,
    param: impl Serial,
    amount: Amount,
) -> ContractInvokeSuccess {
    chain
        .contract_update(
            SIGNER,
            sender,
            sender_addr,
            Energy::from(100_000),
            UpdateContractPayload {
                amount,
                address: contract,
                receive_name: OwnedReceiveName::new_unchecked(format!(
                    "{contract_name}.{entrypoint}"
                )),
                message: OwnedParameter::from_serial(&param).expect("Valid parameter"),
            },
        )
        .expect("Update succeeds")
}

#[allow(clippy::too_many_arguments)]
fn update_error(
    chain: &mut Chain,
    contract: ContractAddress,
    contract_name: &str,
    sender: AccountAddress,
    sender_addr: Address,
    entrypoint: &str,
    param: impl Serial,
    amount: Amount,
) -> ContractError {
    let err = chain
        .contract_update(
            SIGNER,
            sender,
            sender_addr,
            Energy::from(100_000),
            UpdateContractPayload {
                amount,
                address: contract,
                receive_name: OwnedReceiveName::new_unchecked(format!(
                    "{contract_name}.{entrypoint}"
                )),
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
    contract_name: &str,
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
                receive_name: OwnedReceiveName::new_unchecked(format!(
                    "{contract_name}.{entrypoint}"
                )),
                message: OwnedParameter::from_serial(&param).expect("Valid parameter"),
            },
        )
        .expect("View succeeds");
    result.parse_return_value().expect("Deserialize view")
}

fn create_profile(chain: &mut Chain, registry: ContractAddress) {
    update(
        chain,
        registry,
        REGISTRY_CONTRACT,
        ISSUER,
        ISSUER_ADDR,
        "applyIssuer",
        ApplyIssuerParams {
            name: "Example League".to_string(),
            metadata_url: "https://example.com/issuer.json".to_string(),
        },
        Amount::zero(),
    );
    update(
        chain,
        registry,
        REGISTRY_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "approveIssuer",
        ISSUER,
        Amount::zero(),
    );
    update(
        chain,
        registry,
        REGISTRY_CONTRACT,
        ISSUER,
        ISSUER_ADDR,
        "approveCreator",
        ApproveCreatorParams { creator: CREATOR },
        Amount::zero(),
    );
    update(
        chain,
        registry,
        REGISTRY_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createProfile",
        CreateProfileParams {
            issuer: ISSUER,
            name: "Example FC".to_string(),
            kind: ProfileKind::Club,
            metadata_url: "https://example.com/club.json".to_string(),
        },
        Amount::zero(),
    );
    update(
        chain,
        registry,
        REGISTRY_CONTRACT,
        ISSUER,
        ISSUER_ADDR,
        "attestProfile",
        AttestProfileParams {
            profile_id: 1,
            expires_at: None,
        },
        Amount::zero(),
    );
}

fn set_tier(
    chain: &mut Chain,
    membership: ContractAddress,
    tier: u16,
    price: Amount,
    duration_seconds: u64,
    active: bool,
) {
    update(
        chain,
        membership,
        MEMBERSHIP_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "setTier",
        SetTierParams {
            profile_id: 1,
            tier,
            price,
            duration_seconds,
            benefits_hash: format!("ipfs://benefits-{tier}"),
            active,
        },
        Amount::zero(),
    );
}

#[test]
fn test_set_tier_and_subscribe() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        true,
    );

    let tier: Option<Tier> = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "getTier",
        GetTierParams {
            profile_id: 1,
            tier: 1,
        },
    );
    assert_eq!(tier.expect("Tier exists").price, Amount::from_ccd(10));

    update(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier: 1,
            auto_renew: true,
        },
        Amount::from_ccd(10),
    );

    let has_access: bool = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "hasAccess",
        HasAccessParams {
            fan: FAN,
            profile_id: 1,
            min_tier: 1,
        },
    );
    assert!(has_access);

    let has_higher_tier: bool = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "hasAccess",
        HasAccessParams {
            fan: FAN,
            profile_id: 1,
            min_tier: 2,
        },
    );
    assert!(!has_higher_tier);

    let subscription: Option<Subscription> = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "getSubscription",
        GetSubscriptionParams {
            fan: FAN,
            profile_id: 1,
        },
    );
    let subscription = subscription.expect("Subscription exists");
    assert_eq!(subscription.tier, 1);
    assert!(subscription.auto_renew);
    assert!(subscription.expires_at > Timestamp::from_timestamp_millis(0));

    // 500 bps of 10 CCD stays in the contract as the platform fee.
    assert_eq!(
        chain.contract_balance(membership),
        Some(Amount::from_micro_ccd(500_000))
    );

    update(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "withdrawFees",
        (),
        Amount::zero(),
    );
    assert_eq!(chain.contract_balance(membership), Some(Amount::zero()));
}

#[test]
fn test_cancel_only_disables_auto_renew() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        true,
    );
    update(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier: 1,
            auto_renew: true,
        },
        Amount::from_ccd(10),
    );
    update(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "cancel",
        1u64,
        Amount::zero(),
    );

    let subscription: Option<Subscription> = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "getSubscription",
        GetSubscriptionParams {
            fan: FAN,
            profile_id: 1,
        },
    );
    assert!(!subscription.expect("Subscription exists").auto_renew);

    let has_access: bool = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "hasAccess",
        HasAccessParams {
            fan: FAN,
            profile_id: 1,
            min_tier: 1,
        },
    );
    assert!(
        has_access,
        "Cancelling auto-renew must not revoke the paid period"
    );
}

#[test]
fn test_fiat_grant_path() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        true,
    );

    update(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "grantSubscription",
        GrantSubscriptionParams {
            fan: OTHER,
            profile_id: 1,
            tier: 1,
            duration_seconds: 30 * 24 * 60 * 60,
            reference: "invoice-123".to_string(),
        },
        Amount::zero(),
    );

    let has_access: bool = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "hasAccess",
        HasAccessParams {
            fan: OTHER,
            profile_id: 1,
            min_tier: 1,
        },
    );
    assert!(has_access);
}

#[test]
fn test_grant_requires_admin() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        true,
    );

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "grantSubscription",
        GrantSubscriptionParams {
            fan: OTHER,
            profile_id: 1,
            tier: 1,
            duration_seconds: 30 * 24 * 60 * 60,
            reference: "invoice-123".to_string(),
        },
        Amount::zero(),
    );
    assert_eq!(error, ContractError::NotAdmin);
}

#[test]
fn test_subscription_expiry() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 2, Amount::from_ccd(1), 1, true);

    update(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier: 2,
            auto_renew: false,
        },
        Amount::from_ccd(1),
    );

    let has_access: bool = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "hasAccess",
        HasAccessParams {
            fan: FAN,
            profile_id: 1,
            min_tier: 2,
        },
    );
    assert!(has_access);

    chain
        .tick_block_time(Duration::from_millis(2_000))
        .expect("Time advances");

    let has_access: bool = view(
        &chain,
        membership,
        MEMBERSHIP_CONTRACT,
        "hasAccess",
        HasAccessParams {
            fan: FAN,
            profile_id: 1,
            min_tier: 2,
        },
    );
    assert!(!has_access);
}

#[test]
fn test_tier_owner_only() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "setTier",
        SetTierParams {
            profile_id: 1,
            tier: 1,
            price: Amount::from_ccd(10),
            duration_seconds: 30 * 24 * 60 * 60,
            benefits_hash: "ipfs://benefits".to_string(),
            active: true,
        },
        Amount::zero(),
    );
    assert_eq!(error, ContractError::NotProfileOwner);
}

#[test]
fn test_tier_requires_verified_profile() {
    let (mut chain, _registry, membership) = setup();

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "setTier",
        SetTierParams {
            profile_id: 99,
            tier: 1,
            price: Amount::from_ccd(10),
            duration_seconds: 30 * 24 * 60 * 60,
            benefits_hash: "ipfs://benefits".to_string(),
            active: true,
        },
        Amount::zero(),
    );
    assert_eq!(error, ContractError::ProfileNotVerified);
}

#[test]
fn test_inactive_tier_cannot_be_bought() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        false,
    );

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier: 1,
            auto_renew: false,
        },
        Amount::from_ccd(10),
    );
    assert_eq!(error, ContractError::TierInactive);
}

#[test]
fn test_underpayment_rejected() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        true,
    );

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier: 1,
            auto_renew: false,
        },
        Amount::from_ccd(1),
    );
    assert_eq!(error, ContractError::InvalidPayment);
}

#[test]
fn test_overpayment_rejected() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);
    set_tier(
        &mut chain,
        membership,
        1,
        Amount::from_ccd(10),
        30 * 24 * 60 * 60,
        true,
    );

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        FAN,
        FAN_ADDR,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier: 1,
            auto_renew: false,
        },
        Amount::from_ccd(11),
    );
    assert_eq!(error, ContractError::InvalidPayment);
}

#[test]
fn test_grant_requires_existing_tier() {
    let (mut chain, registry, membership) = setup();
    create_profile(&mut chain, registry);

    let error = update_error(
        &mut chain,
        membership,
        MEMBERSHIP_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "grantSubscription",
        GrantSubscriptionParams {
            fan: OTHER,
            profile_id: 1,
            tier: 99,
            duration_seconds: 30 * 24 * 60 * 60,
            reference: "invoice-123".to_string(),
        },
        Amount::zero(),
    );
    assert_eq!(error, ContractError::TierNotFound);
}
