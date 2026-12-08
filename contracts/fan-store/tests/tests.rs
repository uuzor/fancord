use concordium_cis2::*;
use concordium_smart_contract_testing::*;
use concordium_std::{Deserial, Duration, Serial};
use concordium_std_derive::*;
use fan_membership::{InitParams as MembershipInitParams, SetTierParams, SubscribeParams};
use fan_registry::{
    ApplyIssuerParams, ApproveCreatorParams, AttestProfileParams, CreateProfileParams,
    InitParams as RegistryInitParams, ProfileKind, RecordFanVerificationParams,
};
use fan_store::*;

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
const FAN_ADDR: Address = Address::Account(FAN);
const OTHER_ADDR: Address = Address::Account(OTHER);

const REGISTRY_CONTRACT: &str = "FanRegistry";
const MEMBERSHIP_CONTRACT: &str = "FanMembership";
const STORE_CONTRACT: &str = "FanStore";

fn setup() -> (Chain, ContractAddress, ContractAddress, ContractAddress) {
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

    let membership_module = module_load_v1("../fan-membership/concordium-out/module.wasm.v1")
        .expect("Membership module");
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
                param: OwnedParameter::from_serial(&MembershipInitParams {
                    registry: registry_init.contract_address,
                    admin: Some(ADMIN),
                    platform_fee_bps: 500,
                })
                .expect("Valid membership init"),
            },
        )
        .expect("Membership initializes");

    let store_module = module_load_v1("concordium-out/module.wasm.v1").expect("Store module");
    let store_deployment = chain
        .module_deploy_v1(SIGNER, ADMIN, store_module)
        .expect("Store deploys");
    let store_init = chain
        .contract_init(
            SIGNER,
            ADMIN,
            Energy::from(100_000),
            InitContractPayload {
                amount: Amount::zero(),
                mod_ref: store_deployment.module_reference,
                init_name: OwnedContractName::new_unchecked("init_FanStore".to_string()),
                param: OwnedParameter::from_serial(&InitParams {
                    registry: registry_init.contract_address,
                    membership: membership_init.contract_address,
                    admin: Some(ADMIN),
                    platform_fee_bps: 500,
                })
                .expect("Valid store init"),
            },
        )
        .expect("Store initializes");

    (
        chain,
        registry_init.contract_address,
        membership_init.contract_address,
        store_init.contract_address,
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

#[allow(clippy::too_many_arguments)]
fn update_return<T: Deserial>(
    chain: &mut Chain,
    contract: ContractAddress,
    contract_name: &str,
    sender: AccountAddress,
    sender_addr: Address,
    entrypoint: &str,
    param: impl Serial,
    amount: Amount,
) -> T {
    update(
        chain,
        contract,
        contract_name,
        sender,
        sender_addr,
        entrypoint,
        param,
        amount,
    )
    .parse_return_value()
    .expect("Deserialize return value")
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

fn set_tier(chain: &mut Chain, membership: ContractAddress, tier: u16, price: Amount) {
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
            duration_seconds: 30 * 24 * 60 * 60,
            benefits_hash: format!("ipfs://benefits-{tier}"),
            metadata_url: format!("ipfs://membership-{tier}"),
            metadata_hash: None,
            active: true,
        },
        Amount::zero(),
    );
}

fn verify_fan(chain: &mut Chain, registry: ContractAddress, fan: AccountAddress) {
    let expires_at = chain
        .block_time()
        .checked_add(Duration::from_days(30))
        .expect("Valid expiry");
    update(
        chain,
        registry,
        REGISTRY_CONTRACT,
        VERIFIER,
        VERIFIER_ADDR,
        "recordFanVerification",
        RecordFanVerificationParams { fan, expires_at },
        Amount::zero(),
    );
}

fn subscribe(
    chain: &mut Chain,
    membership: ContractAddress,
    fan: AccountAddress,
    fan_addr: Address,
    tier: u16,
    price: Amount,
) {
    update(
        chain,
        membership,
        MEMBERSHIP_CONTRACT,
        fan,
        fan_addr,
        "subscribe",
        SubscribeParams {
            profile_id: 1,
            tier,
            auto_renew: false,
        },
        price,
    );
}

#[allow(clippy::too_many_arguments)]
fn create_drop(
    chain: &mut Chain,
    store: ContractAddress,
    kind: DropKind,
    price: Amount,
    capacity: u32,
    max_per_fan: u16,
    requires_verification: bool,
    min_tier: u16,
    transferable: bool,
) -> DropId {
    let now = chain.block_time();
    let sale_end = now
        .checked_add(Duration::from_days(1))
        .expect("Valid sale end");
    update_return(
        chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createDrop",
        CreateDropParams {
            profile_id: 1,
            name: "Example drop".to_string(),
            metadata_url: "https://example.com/drops/1".to_string(),
            kind,
            price,
            capacity,
            sale_start: now,
            sale_end,
            requires_verification,
            min_tier,
            max_per_fan,
            transferable,
        },
        Amount::zero(),
    )
}

fn set_discount(
    chain: &mut Chain,
    store: ContractAddress,
    drop_id: DropId,
    tier: u16,
    discount_bps: u16,
) {
    update(
        chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "setTierDiscount",
        SetTierDiscountParams {
            drop_id,
            tier,
            discount_bps,
        },
        Amount::zero(),
    );
}

#[allow(clippy::too_many_arguments)]
fn buy_physical(
    chain: &mut Chain,
    store: ContractAddress,
    fan: AccountAddress,
    fan_addr: Address,
    drop_id: DropId,
    quantity: u16,
    amount: Amount,
    reference: &str,
) -> ContractInvokeSuccess {
    update(
        chain,
        store,
        STORE_CONTRACT,
        fan,
        fan_addr,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity,
            order_reference: reference.to_string(),
        },
        amount,
    )
}

fn buy_collectible(
    chain: &mut Chain,
    store: ContractAddress,
    fan: AccountAddress,
    fan_addr: Address,
    drop_id: DropId,
    quantity: u16,
    amount: Amount,
) -> ContractInvokeSuccess {
    update(
        chain,
        store,
        STORE_CONTRACT,
        fan,
        fan_addr,
        "buyCollectible",
        BuyCollectibleParams { drop_id, quantity },
        amount,
    )
}

fn collectible_id(id: u32) -> CollectibleId {
    CollectibleId::from(id)
}

fn get_drop(chain: &Chain, store: ContractAddress, id: DropId) -> Drop {
    view::<Option<Drop>>(chain, store, STORE_CONTRACT, "getDrop", id).expect("Drop exists")
}

fn get_order(chain: &Chain, store: ContractAddress, id: OrderId) -> Order {
    view::<Option<Order>>(chain, store, STORE_CONTRACT, "getOrder", id).expect("Order exists")
}

fn get_collectible(chain: &Chain, store: ContractAddress, id: u32) -> Collectible {
    view::<Option<Collectible>>(
        chain,
        store,
        STORE_CONTRACT,
        "getCollectible",
        collectible_id(id),
    )
    .expect("Collectible exists")
}

fn balance_of(
    chain: &Chain,
    store: ContractAddress,
    address: Address,
    id: u32,
) -> CollectibleAmount {
    let response: BalanceOfQueryResponse<CollectibleAmount> = view(
        chain,
        store,
        STORE_CONTRACT,
        "balanceOf",
        BalanceOfQueryParams {
            queries: vec![BalanceOfQuery {
                token_id: collectible_id(id),
                address,
            }],
        },
    );
    response.0[0]
}

#[test]
fn test_physical_drop_with_member_discount_and_gates() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    verify_fan(&mut chain, registry, FAN);
    subscribe(
        &mut chain,
        membership,
        FAN,
        FAN_ADDR,
        1,
        Amount::from_ccd(10),
    );

    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(100),
        2,
        1,
        true,
        1,
        false,
    );
    set_discount(&mut chain, store, drop_id, 1, 1_000);

    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(90),
        "order-1",
    );
    let order = get_order(&chain, store, 0);
    assert_eq!(order.fan, FAN);
    assert_eq!(order.paid, Amount::from_ccd(90));
    assert_eq!(order.reference, "order-1");
    assert_eq!(order.status, OrderStatus::Paid);
    assert_eq!(get_drop(&chain, store, drop_id).sold, 1);
    assert_eq!(
        get_drop(&chain, store, drop_id).escrow,
        Amount::from_ccd(90)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "order-2".to_string(),
        },
        Amount::from_ccd(90),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::PerFanLimitExceeded)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "order-3".to_string(),
        },
        Amount::from_ccd(100),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::FanNotVerified)
    );

    verify_fan(&mut chain, registry, OTHER);
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "order-4".to_string(),
        },
        Amount::from_ccd(100),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SubscriptionRequired)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "order-5".to_string(),
        },
        Amount::from_ccd(100),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::PerFanLimitExceeded)
    );

    let discount: Option<u16> = view(
        &chain,
        store,
        STORE_CONTRACT,
        "getTierDiscount",
        GetTierDiscountParams { drop_id, tier: 1 },
    );
    assert_eq!(discount, Some(1_000));

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "setTierDiscount",
        SetTierDiscountParams {
            drop_id,
            tier: 1,
            discount_bps: 500,
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::NotProfileOwner)
    );
}

#[test]
fn test_public_physical_and_tier_discounts() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    set_tier(&mut chain, membership, 2, Amount::from_ccd(20));
    verify_fan(&mut chain, registry, FAN);
    verify_fan(&mut chain, registry, OTHER);
    subscribe(
        &mut chain,
        membership,
        FAN,
        FAN_ADDR,
        1,
        Amount::from_ccd(10),
    );
    subscribe(
        &mut chain,
        membership,
        OTHER,
        OTHER_ADDR,
        2,
        Amount::from_ccd(20),
    );

    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(100),
        4,
        2,
        false,
        0,
        false,
    );
    set_discount(&mut chain, store, drop_id, 1, 500);
    set_discount(&mut chain, store, drop_id, 2, 1_500);

    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(95),
        "fan-tier-1",
    );
    buy_physical(
        &mut chain,
        store,
        OTHER,
        OTHER_ADDR,
        drop_id,
        1,
        Amount::from_ccd(85),
        "fan-tier-2",
    );
    buy_physical(
        &mut chain,
        store,
        ADMIN,
        ADMIN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(100),
        "public",
    );

    assert_eq!(get_order(&chain, store, 0).paid, Amount::from_ccd(95));
    assert_eq!(get_order(&chain, store, 1).paid, Amount::from_ccd(85));
    assert_eq!(get_order(&chain, store, 2).paid, Amount::from_ccd(100));
    assert_eq!(
        get_drop(&chain, store, drop_id).escrow,
        Amount::from_ccd(280)
    );
}

#[test]
fn test_collectible_mint_transfer_and_metadata() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));

    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Collectible,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        true,
    );
    buy_collectible(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(10),
    );
    let collectible = get_collectible(&chain, store, 0);
    assert_eq!(collectible.owner, FAN_ADDR);
    assert_eq!(collectible.status, CollectibleStatus::Valid);
    assert_eq!(collectible.paid_price, Amount::from_ccd(10));
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 0), 1.into());

    let supports: SupportsQueryResponse = view(
        &chain,
        store,
        STORE_CONTRACT,
        "supports",
        SupportsQueryParams {
            queries: vec![StandardIdentifierOwned::new_unchecked("CIS-2".to_string())],
        },
    );
    assert!(matches!(supports.results[0], SupportResult::Support));

    let metadata: TokenMetadataQueryResponse = view(
        &chain,
        store,
        STORE_CONTRACT,
        "tokenMetadata",
        TokenMetadataQueryParams {
            queries: vec![collectible_id(0)],
        },
    );
    assert!(metadata.0[0].url.contains("drops/1"));

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "transfer",
        TransferParams::<CollectibleId, CollectibleAmount>(vec![concordium_cis2::Transfer {
            token_id: collectible_id(0),
            amount: 1.into(),
            from: FAN_ADDR,
            to: Receiver::Account(OTHER),
            data: AdditionalData::empty(),
        }]),
        Amount::zero(),
    );
    assert_eq!(get_collectible(&chain, store, 0).owner, OTHER_ADDR);
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 0), 0.into());
    assert_eq!(balance_of(&chain, store, OTHER_ADDR, 0), 1.into());

    let non_transferable_drop = create_drop(
        &mut chain,
        store,
        DropKind::Collectible,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        false,
    );
    buy_collectible(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        non_transferable_drop,
        1,
        Amount::from_ccd(10),
    );
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "transfer",
        TransferParams::<CollectibleId, CollectibleAmount>(vec![concordium_cis2::Transfer {
            token_id: collectible_id(1),
            amount: 1.into(),
            from: FAN_ADDR,
            to: Receiver::Account(OTHER),
            data: AdditionalData::empty(),
        }]),
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::CollectibleNotTransferable)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id: non_transferable_drop,
            quantity: 1,
            order_reference: "wrong-kind".to_string(),
        },
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::WrongDropKind)
    );
}

#[test]
fn test_cancel_and_refund_physical() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        false,
    );
    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(10),
        "order-1",
    );
    assert_eq!(chain.contract_balance(store), Some(Amount::from_ccd(10)));

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "cancelDrop",
        drop_id,
        Amount::zero(),
    );
    assert_eq!(
        get_drop(&chain, store, drop_id).status,
        DropStatus::Cancelled
    );

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundOrder",
        0u64,
        Amount::zero(),
    );
    assert_eq!(get_order(&chain, store, 0).status, OrderStatus::Refunded);
    assert_eq!(get_drop(&chain, store, drop_id).refunded, 1);
    assert_eq!(get_drop(&chain, store, drop_id).escrow, Amount::zero());
    assert_eq!(chain.contract_balance(store), Some(Amount::zero()));

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundOrder",
        0u64,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::OrderNotRefundable)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleDrop",
        drop_id,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::DropNotActive)
    );
}

#[test]
fn test_cancel_and_refund_collectible() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Collectible,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        true,
    );
    buy_collectible(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(10),
    );
    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "cancelDrop",
        drop_id,
        Amount::zero(),
    );
    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundCollectible",
        collectible_id(0),
        Amount::zero(),
    );
    assert_eq!(
        get_collectible(&chain, store, 0).status,
        CollectibleStatus::Refunded
    );
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 0), 0.into());
    assert_eq!(get_drop(&chain, store, drop_id).refunded, 1);
    assert_eq!(get_drop(&chain, store, drop_id).escrow, Amount::zero());
    assert_eq!(chain.contract_balance(store), Some(Amount::zero()));

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundCollectible",
        collectible_id(0),
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::CollectibleNotRefundable)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "transfer",
        TransferParams::<CollectibleId, CollectibleAmount>(vec![concordium_cis2::Transfer {
            token_id: collectible_id(0),
            amount: 1.into(),
            from: FAN_ADDR,
            to: Receiver::Account(OTHER),
            data: AdditionalData::empty(),
        }]),
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::CollectibleNotValid)
    );
}

#[test]
fn test_settle_and_fee_withdrawal() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        false,
    );
    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(10),
        "order-1",
    );
    buy_physical(
        &mut chain,
        store,
        OTHER,
        OTHER_ADDR,
        drop_id,
        1,
        Amount::from_ccd(10),
        "order-2",
    );
    assert_eq!(chain.contract_balance(store), Some(Amount::from_ccd(20)));

    let sale_end = get_drop(&chain, store, drop_id).sale_end;
    let now = chain.block_time();
    chain
        .tick_block_time(sale_end.duration_since(now).expect("Future sale end"))
        .expect("Time advances");

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleDrop",
        drop_id,
        Amount::zero(),
    );
    assert!(get_drop(&chain, store, drop_id).settled);
    assert_eq!(get_drop(&chain, store, drop_id).escrow, Amount::zero());
    assert_eq!(chain.contract_balance(store), Some(Amount::from_ccd(1)));
    assert_eq!(
        view::<Amount>(&chain, store, STORE_CONTRACT, "getPlatformFees", ()),
        Amount::from_ccd(1)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleDrop",
        drop_id,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::DropAlreadySettled)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "withdrawFees",
        (),
        Amount::zero(),
    );
    assert_eq!(error, ContractError::Custom(CustomContractError::NotAdmin));

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "withdrawFees",
        (),
        Amount::zero(),
    );
    assert_eq!(chain.contract_balance(store), Some(Amount::zero()));
}

#[test]
fn test_sale_window_and_capacity() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));

    let now = chain.block_time();
    let sale_start = now
        .checked_add(Duration::from_hours(1))
        .expect("Valid start");
    let sale_end = now.checked_add(Duration::from_hours(2)).expect("Valid end");
    let drop_id: DropId = update_return(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createDrop",
        CreateDropParams {
            profile_id: 1,
            name: "Timed drop".to_string(),
            metadata_url: "https://example.com/drops/timed".to_string(),
            kind: DropKind::Physical,
            price: Amount::from_ccd(1),
            capacity: 1,
            sale_start,
            sale_end,
            requires_verification: false,
            min_tier: 0,
            max_per_fan: 1,
            transferable: false,
        },
        Amount::zero(),
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "early".to_string(),
        },
        Amount::from_ccd(1),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SaleNotOpen)
    );

    chain
        .tick_block_time(Duration::from_hours(1))
        .expect("Time advances");
    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        drop_id,
        1,
        Amount::from_ccd(1),
        "on-time",
    );

    chain
        .tick_block_time(Duration::from_hours(2))
        .expect("Time advances");
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "late".to_string(),
        },
        Amount::from_ccd(1),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SaleClosed)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "cancelDrop",
        drop_id,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SaleClosed)
    );

    let capacity_drop = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(1),
        1,
        1,
        false,
        0,
        false,
    );
    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        capacity_drop,
        1,
        Amount::from_ccd(1),
        "first",
    );
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id: capacity_drop,
            quantity: 1,
            order_reference: "second".to_string(),
        },
        Amount::from_ccd(1),
    );
    assert_eq!(error, ContractError::Custom(CustomContractError::SoldOut));
}

#[test]
fn test_drop_creation_authorization_and_validation() {
    let (mut chain, registry, _membership, store) = setup();
    create_profile(&mut chain, registry);
    let now = chain.block_time();
    let sale_end = now.checked_add(Duration::from_days(1)).expect("Valid end");

    let params = CreateDropParams {
        profile_id: 1,
        name: "Invalid".to_string(),
        metadata_url: "https://example.com/drops/invalid".to_string(),
        kind: DropKind::Physical,
        price: Amount::from_ccd(1),
        capacity: 0,
        sale_start: now,
        sale_end,
        requires_verification: false,
        min_tier: 0,
        max_per_fan: 1,
        transferable: false,
    };
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createDrop",
        params,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::InvalidCapacity)
    );

    let params = CreateDropParams {
        profile_id: 1,
        name: "Invalid".to_string(),
        metadata_url: "https://example.com/drops/invalid".to_string(),
        kind: DropKind::Physical,
        price: Amount::from_ccd(1),
        capacity: 1,
        sale_start: sale_end,
        sale_end: now,
        requires_verification: false,
        min_tier: 0,
        max_per_fan: 1,
        transferable: false,
    };
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createDrop",
        params,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::InvalidTimeWindow)
    );

    let params = CreateDropParams {
        profile_id: 1,
        name: "Unauthorized".to_string(),
        metadata_url: "https://example.com/drops/unauthorized".to_string(),
        kind: DropKind::Physical,
        price: Amount::from_ccd(1),
        capacity: 1,
        sale_start: now,
        sale_end,
        requires_verification: false,
        min_tier: 0,
        max_per_fan: 1,
        transferable: false,
    };
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "createDrop",
        params,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::NotProfileOwner)
    );
}

#[test]
fn test_invalid_discount_and_wrong_kind() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    let physical_drop = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        false,
    );
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "setTierDiscount",
        SetTierDiscountParams {
            drop_id: physical_drop,
            tier: 1,
            discount_bps: 10_001,
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::InvalidDiscount)
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyCollectible",
        BuyCollectibleParams {
            drop_id: physical_drop,
            quantity: 1,
        },
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::WrongDropKind)
    );

    let collectible_drop = create_drop(
        &mut chain,
        store,
        DropKind::Collectible,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        true,
    );
    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id: collectible_drop,
            quantity: 1,
            order_reference: "wrong-kind".to_string(),
        },
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::WrongDropKind)
    );
}

#[test]
fn test_quantities_and_multiple_refunds() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));

    let collectible_drop = create_drop(
        &mut chain,
        store,
        DropKind::Collectible,
        Amount::from_ccd(10),
        3,
        3,
        false,
        0,
        true,
    );
    buy_collectible(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        collectible_drop,
        2,
        Amount::from_ccd(20),
    );
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 0), 1.into());
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 1), 1.into());
    assert_eq!(get_drop(&chain, store, collectible_drop).sold, 2);
    assert_eq!(
        get_drop(&chain, store, collectible_drop).escrow,
        Amount::from_ccd(20)
    );

    let physical_drop = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(10),
        3,
        3,
        false,
        0,
        false,
    );
    buy_physical(
        &mut chain,
        store,
        FAN,
        FAN_ADDR,
        physical_drop,
        2,
        Amount::from_ccd(20),
        "bulk-order",
    );
    let order = get_order(&chain, store, 0);
    assert_eq!(order.quantity, 2);
    assert_eq!(order.paid, Amount::from_ccd(20));
    assert_eq!(get_drop(&chain, store, physical_drop).sold, 2);

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "cancelDrop",
        collectible_drop,
        Amount::zero(),
    );
    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "cancelDrop",
        physical_drop,
        Amount::zero(),
    );

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundCollectible",
        collectible_id(0),
        Amount::zero(),
    );
    assert_eq!(
        get_drop(&chain, store, collectible_drop).escrow,
        Amount::from_ccd(10)
    );
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 0), 0.into());
    assert_eq!(balance_of(&chain, store, FAN_ADDR, 1), 1.into());

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundCollectible",
        collectible_id(1),
        Amount::zero(),
    );
    assert_eq!(
        get_drop(&chain, store, collectible_drop).escrow,
        Amount::zero()
    );

    update(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundOrder",
        0u64,
        Amount::zero(),
    );
    assert_eq!(get_order(&chain, store, 0).status, OrderStatus::Refunded);
    assert_eq!(
        get_drop(&chain, store, physical_drop).escrow,
        Amount::zero()
    );
    assert_eq!(chain.contract_balance(store), Some(Amount::zero()));
}

#[test]
fn test_revoked_profile_blocks_new_sales() {
    let (mut chain, registry, membership, store) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership, 1, Amount::from_ccd(10));
    let drop_id = create_drop(
        &mut chain,
        store,
        DropKind::Physical,
        Amount::from_ccd(10),
        2,
        1,
        false,
        0,
        false,
    );

    update(
        &mut chain,
        registry,
        REGISTRY_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "revokeProfile",
        1u64,
        Amount::zero(),
    );

    let error = update_error(
        &mut chain,
        store,
        STORE_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyPhysical",
        BuyPhysicalParams {
            drop_id,
            quantity: 1,
            order_reference: "revoked-profile".to_string(),
        },
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::ProfileNotVerified)
    );
}
