use concordium_cis2::*;
use concordium_smart_contract_testing::*;
use concordium_std::{Deserial, Duration, Serial};
use concordium_std_derive::*;
use fan_membership::{InitParams as MembershipInitParams, SetTierParams, SubscribeParams};
use fan_registry::{
    ApplyIssuerParams, ApproveCreatorParams, AttestProfileParams, CreateProfileParams,
    InitParams as RegistryInitParams, ProfileKind, RecordFanVerificationParams,
};
use fan_ticketing::*;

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
const TICKETING_CONTRACT: &str = "FanTicketing";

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

    let ticketing_module =
        module_load_v1("concordium-out/module.wasm.v1").expect("Ticketing module");
    let ticketing_deployment = chain
        .module_deploy_v1(SIGNER, ADMIN, ticketing_module)
        .expect("Ticketing deploys");
    let ticketing_init = chain
        .contract_init(
            SIGNER,
            ADMIN,
            Energy::from(100_000),
            InitContractPayload {
                amount: Amount::zero(),
                mod_ref: ticketing_deployment.module_reference,
                init_name: OwnedContractName::new_unchecked("init_FanTicketing".to_string()),
                param: OwnedParameter::from_serial(&InitParams {
                    registry: registry_init.contract_address,
                    membership: membership_init.contract_address,
                    admin: Some(ADMIN),
                    platform_fee_bps: 500,
                })
                .expect("Valid ticketing init"),
            },
        )
        .expect("Ticketing initializes");

    (
        chain,
        registry_init.contract_address,
        membership_init.contract_address,
        ticketing_init.contract_address,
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

fn set_tier(chain: &mut Chain, membership: ContractAddress) {
    update(
        chain,
        membership,
        MEMBERSHIP_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "setTier",
        SetTierParams {
            profile_id: 1,
            tier: 1,
            price: Amount::from_ccd(10),
            duration_seconds: 30 * 24 * 60 * 60,
            benefits_hash: "ipfs://benefits-1".to_string(),
            metadata_url: "ipfs://membership-1".to_string(),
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
            tier: 1,
            auto_renew: false,
        },
        Amount::from_ccd(10),
    );
}

#[allow(clippy::too_many_arguments)]
fn create_event(
    chain: &mut Chain,
    ticketing: ContractAddress,
    requires_verification: bool,
    min_tier: u16,
    price: Amount,
    capacity: u32,
    max_tickets_per_fan: u16,
    transferable: bool,
    resale_allowed: bool,
    resale_cap_bps: u16,
) -> EventId {
    let now = chain.block_time();
    let starts_at = now
        .checked_add(Duration::from_days(1))
        .expect("Valid start");
    let ends_at = starts_at
        .checked_add(Duration::from_hours(4))
        .expect("Valid end");
    let sale_end = starts_at;
    update_return(
        chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createEvent",
        CreateEventParams {
            profile_id: 1,
            name: "Example FC vs Rival".to_string(),
            venue: "Example Stadium".to_string(),
            starts_at,
            ends_at,
            sale_start: now,
            sale_end,
            min_tier,
            requires_verification,
            max_tickets_per_fan,
            price,
            capacity,
            resale_allowed,
            resale_cap_bps,
            transferable,
            metadata_url: "https://example.com/events/1".to_string(),
        },
        Amount::zero(),
    )
}

fn buy(
    chain: &mut Chain,
    ticketing: ContractAddress,
    fan: AccountAddress,
    fan_addr: Address,
    event_id: EventId,
    quantity: u16,
    amount: Amount,
) -> ContractInvokeSuccess {
    update(
        chain,
        ticketing,
        TICKETING_CONTRACT,
        fan,
        fan_addr,
        "buyTickets",
        BuyTicketsParams { event_id, quantity },
        amount,
    )
}

fn buy_error(
    chain: &mut Chain,
    ticketing: ContractAddress,
    fan: AccountAddress,
    fan_addr: Address,
    event_id: EventId,
    quantity: u16,
    amount: Amount,
) -> ContractError {
    update_error(
        chain,
        ticketing,
        TICKETING_CONTRACT,
        fan,
        fan_addr,
        "buyTickets",
        BuyTicketsParams { event_id, quantity },
        amount,
    )
}

fn ticket_id(id: u32) -> TicketId {
    TicketId::from(id)
}

fn get_ticket(chain: &Chain, ticketing: ContractAddress, id: u32) -> Ticket {
    view::<Option<Ticket>>(
        chain,
        ticketing,
        TICKETING_CONTRACT,
        "getTicket",
        ticket_id(id),
    )
    .expect("Ticket exists")
}

fn get_event(chain: &Chain, ticketing: ContractAddress, id: EventId) -> Event {
    view::<Option<Event>>(chain, ticketing, TICKETING_CONTRACT, "getEvent", id)
        .expect("Event exists")
}

fn balance_of(
    chain: &Chain,
    ticketing: ContractAddress,
    address: Address,
    id: u32,
) -> TicketAmount {
    let response: BalanceOfQueryResponse<TicketAmount> = view(
        chain,
        ticketing,
        TICKETING_CONTRACT,
        "balanceOf",
        BalanceOfQueryParams {
            queries: vec![BalanceOfQuery {
                token_id: ticket_id(id),
                address,
            }],
        },
    );
    response.0[0]
}

fn transfer_ticket(
    chain: &mut Chain,
    ticketing: ContractAddress,
    sender: AccountAddress,
    sender_addr: Address,
    id: u32,
    from: Address,
    to: Address,
) -> ContractInvokeSuccess {
    update(
        chain,
        ticketing,
        TICKETING_CONTRACT,
        sender,
        sender_addr,
        "transfer",
        TransferParams::<TicketId, TicketAmount>(vec![concordium_cis2::Transfer {
            token_id: ticket_id(id),
            amount: 1.into(),
            from,
            to: Receiver::Account(match to {
                Address::Account(account) => account,
                Address::Contract(_) => panic!("Test only transfers to accounts"),
            }),
            data: AdditionalData::empty(),
        }]),
        Amount::zero(),
    )
}

#[test]
fn test_presale_gates_and_per_fan_limit() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    verify_fan(&mut chain, registry, FAN);

    let event_id = create_event(
        &mut chain,
        ticketing,
        true,
        1,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
    );

    let error = buy_error(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SubscriptionRequired)
    );

    subscribe(&mut chain, membership, FAN, FAN_ADDR);
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );

    let ticket = get_ticket(&chain, ticketing, 0);
    assert_eq!(ticket.owner, FAN_ADDR);
    assert_eq!(ticket.status, TicketStatus::Valid);
    assert_eq!(get_event(&chain, ticketing, event_id).sold, 1);
    assert_eq!(
        view::<u32>(
            &chain,
            ticketing,
            TICKETING_CONTRACT,
            "getFanEventCount",
            GetFanEventCountParams { fan: FAN, event_id },
        ),
        1
    );
    assert_eq!(balance_of(&chain, ticketing, FAN_ADDR, 0), 1.into());

    let error = buy_error(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::PerFanLimitExceeded)
    );

    let error = buy_error(
        &mut chain,
        ticketing,
        ADMIN,
        ADMIN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::FanNotVerified)
    );

    let supports: SupportsQueryResponse = view(
        &chain,
        ticketing,
        TICKETING_CONTRACT,
        "supports",
        SupportsQueryParams {
            queries: vec![StandardIdentifierOwned::new_unchecked("CIS-2".to_string())],
        },
    );
    assert!(matches!(supports.results[0], SupportResult::Support));

    let metadata: TokenMetadataQueryResponse = view(
        &chain,
        ticketing,
        TICKETING_CONTRACT,
        "tokenMetadata",
        TokenMetadataQueryParams {
            queries: vec![ticket_id(0)],
        },
    );
    assert!(metadata.0[0].url.contains("events/1"));
}

#[test]
fn test_public_event_and_buy_for_another_fan() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    verify_fan(&mut chain, registry, FAN);
    verify_fan(&mut chain, registry, OTHER);

    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(5),
        2,
        1,
        false,
        false,
        0,
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyTicketsFor",
        BuyTicketsForParams {
            fan: OTHER,
            event_id,
            quantity: 1,
        },
        Amount::from_ccd(5),
    );

    let ticket = get_ticket(&chain, ticketing, 0);
    assert_eq!(ticket.owner, OTHER_ADDR);
    assert_eq!(
        view::<u32>(
            &chain,
            ticketing,
            TICKETING_CONTRACT,
            "getFanEventCount",
            GetFanEventCountParams {
                fan: OTHER,
                event_id,
            },
        ),
        1
    );

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyTicketsFor",
        BuyTicketsForParams {
            fan: OTHER,
            event_id,
            quantity: 1,
        },
        Amount::from_ccd(5),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::PerFanLimitExceeded)
    );

    // ADMIN is not verified, but this is a public event.
    buy(
        &mut chain,
        ticketing,
        ADMIN,
        ADMIN_ADDR,
        event_id,
        1,
        Amount::from_ccd(5),
    );
}

#[test]
fn test_sale_window() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);

    let now = chain.block_time();
    let sale_start = now
        .checked_add(Duration::from_hours(1))
        .expect("Valid start");
    let sale_end = now.checked_add(Duration::from_hours(2)).expect("Valid end");
    let starts_at = now
        .checked_add(Duration::from_hours(3))
        .expect("Valid event start");
    let ends_at = now
        .checked_add(Duration::from_hours(4))
        .expect("Valid event end");
    let event_id: EventId = update_return(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createEvent",
        CreateEventParams {
            profile_id: 1,
            name: "Timed event".to_string(),
            venue: "Venue".to_string(),
            starts_at,
            ends_at,
            sale_start,
            sale_end,
            min_tier: 0,
            requires_verification: false,
            max_tickets_per_fan: 1,
            price: Amount::from_ccd(1),
            capacity: 2,
            resale_allowed: false,
            resale_cap_bps: 0,
            transferable: false,
            metadata_url: "https://example.com/events/timed".to_string(),
        },
        Amount::zero(),
    );

    let error = buy_error(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(1),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SaleNotOpen)
    );

    chain
        .tick_block_time(Duration::from_hours(1))
        .expect("Time advances");
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(1),
    );

    chain
        .tick_block_time(Duration::from_hours(2))
        .expect("Time advances");
    let error = buy_error(
        &mut chain,
        ticketing,
        OTHER,
        OTHER_ADDR,
        event_id,
        1,
        Amount::from_ccd(1),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SaleClosed)
    );
}

#[test]
fn test_cancel_and_refund() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    assert_eq!(
        chain.contract_balance(ticketing),
        Some(Amount::from_ccd(10))
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "cancelEvent",
        event_id,
        Amount::zero(),
    );
    assert_eq!(
        get_event(&chain, ticketing, event_id).status,
        EventStatus::Cancelled
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundTicket",
        ScanTicketParams {
            ticket_id: ticket_id(0),
        },
        Amount::zero(),
    );
    let ticket = get_ticket(&chain, ticketing, 0);
    assert_eq!(ticket.status, TicketStatus::Refunded);
    assert_eq!(balance_of(&chain, ticketing, FAN_ADDR, 0), 0.into());
    assert_eq!(get_event(&chain, ticketing, event_id).refunded_primary, 1);
    assert_eq!(chain.contract_balance(ticketing), Some(Amount::zero()));

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "refundTicket",
        ScanTicketParams {
            ticket_id: ticket_id(0),
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::TicketNotValid)
    );

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleEvent",
        event_id,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::EventNotActive)
    );
}

#[test]
fn test_settle_and_fee_withdrawal() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    buy(
        &mut chain,
        ticketing,
        OTHER,
        OTHER_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    assert_eq!(
        chain.contract_balance(ticketing),
        Some(Amount::from_ccd(20))
    );

    let starts_at = get_event(&chain, ticketing, event_id).starts_at;
    let now = chain.block_time();
    chain
        .tick_block_time(starts_at.duration_since(now).expect("Future event"))
        .expect("Time advances");

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleEvent",
        event_id,
        Amount::zero(),
    );
    assert!(get_event(&chain, ticketing, event_id).settled);
    assert_eq!(chain.contract_balance(ticketing), Some(Amount::from_ccd(1)));
    assert_eq!(
        view::<Amount>(&chain, ticketing, TICKETING_CONTRACT, "getPlatformFees", (),),
        Amount::from_ccd(1)
    );

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleEvent",
        event_id,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::EventAlreadySettled)
    );

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "withdrawFees",
        (),
        Amount::zero(),
    );
    assert_eq!(error, ContractError::Custom(CustomContractError::NotAdmin));

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "withdrawFees",
        (),
        Amount::zero(),
    );
    assert_eq!(chain.contract_balance(ticketing), Some(Amount::zero()));
}

#[test]
fn test_scan_ticket() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    let starts_at = get_event(&chain, ticketing, event_id).starts_at;
    let now = chain.block_time();
    let scan_time = starts_at
        .checked_sub(Duration::from_hours(1))
        .expect("Scan window");
    chain
        .tick_block_time(scan_time.duration_since(now).expect("Future scan"))
        .expect("Time advances");

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "scanTicket",
        ScanTicketParams {
            ticket_id: ticket_id(0),
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::NotAuthorized)
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "scanTicket",
        ScanTicketParams {
            ticket_id: ticket_id(0),
        },
        Amount::zero(),
    );
    let ticket = get_ticket(&chain, ticketing, 0);
    assert_eq!(ticket.status, TicketStatus::Scanned);
    assert!(ticket.scanned_at.is_some());

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "scanTicket",
        ScanTicketParams {
            ticket_id: ticket_id(0),
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::TicketNotValid)
    );
}

#[test]
fn test_transfer_and_operator() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        true,
        false,
        0,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "updateOperator",
        UpdateOperatorParams(vec![UpdateOperator {
            operator: OTHER_ADDR,
            update: OperatorUpdate::Add,
        }]),
        Amount::zero(),
    );
    let operators: OperatorOfQueryResponse = view(
        &chain,
        ticketing,
        TICKETING_CONTRACT,
        "operatorOf",
        OperatorOfQueryParams {
            queries: vec![OperatorOfQuery {
                owner: FAN_ADDR,
                address: OTHER_ADDR,
            }],
        },
    );
    assert!(operators.0[0]);

    transfer_ticket(
        &mut chain, ticketing, OTHER, OTHER_ADDR, 0, FAN_ADDR, OTHER_ADDR,
    );
    assert_eq!(get_ticket(&chain, ticketing, 0).owner, OTHER_ADDR);
    assert_eq!(balance_of(&chain, ticketing, FAN_ADDR, 0), 0.into());
    assert_eq!(balance_of(&chain, ticketing, OTHER_ADDR, 0), 1.into());

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        ADMIN,
        ADMIN_ADDR,
        "transfer",
        TransferParams::<TicketId, TicketAmount>(vec![concordium_cis2::Transfer {
            token_id: ticket_id(0),
            amount: 1.into(),
            from: FAN_ADDR,
            to: Receiver::Account(ADMIN),
            data: AdditionalData::empty(),
        }]),
        Amount::zero(),
    );
    assert_eq!(error, ContractError::Unauthorized);

    let non_transferable_event = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        non_transferable_event,
        1,
        Amount::from_ccd(10),
    );
    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "transfer",
        TransferParams::<TicketId, TicketAmount>(vec![concordium_cis2::Transfer {
            token_id: ticket_id(1),
            amount: 1.into(),
            from: FAN_ADDR,
            to: Receiver::Account(OTHER),
            data: AdditionalData::empty(),
        }]),
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::TicketNotTransferable)
    );
}

#[test]
fn test_resale_cap_and_escrow() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        true,
        true,
        1_000,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "resellTicket",
        ResellTicketParams {
            ticket_id: ticket_id(0),
            price: Amount::from_ccd(11),
        },
        Amount::zero(),
    );
    let listing: Option<Listing> = view(
        &chain,
        ticketing,
        TICKETING_CONTRACT,
        "getListing",
        ticket_id(0),
    );
    assert_eq!(listing.expect("Listing exists").price, Amount::from_ccd(11));

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "resellTicket",
        ResellTicketParams {
            ticket_id: ticket_id(0),
            price: Amount::from_ccd(12),
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::ResalePriceTooHigh)
    );

    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyResale",
        BuyResaleParams {
            ticket_id: ticket_id(0),
        },
        Amount::from_ccd(11),
    );
    assert_eq!(get_ticket(&chain, ticketing, 0).owner, OTHER_ADDR);
    assert!(get_ticket(&chain, ticketing, 0).resold);

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "resellTicket",
        ResellTicketParams {
            ticket_id: ticket_id(0),
            price: Amount::from_ccd(11),
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::TicketNotTransferable)
    );

    let starts_at = get_event(&chain, ticketing, event_id).starts_at;
    let now = chain.block_time();
    chain
        .tick_block_time(starts_at.duration_since(now).expect("Future event"))
        .expect("Time advances");
    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "settleEvent",
        event_id,
        Amount::zero(),
    );
    assert_eq!(
        view::<Amount>(&chain, ticketing, TICKETING_CONTRACT, "getPlatformFees", (),),
        Amount::from_micro_ccd(1_050_000)
    );
    assert_eq!(
        chain.contract_balance(ticketing),
        Some(Amount::from_micro_ccd(1_050_000))
    );
}

#[test]
fn test_event_creation_authorization_and_windows() {
    let (mut chain, registry, _membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    let now = chain.block_time();
    let starts_at = now
        .checked_add(Duration::from_days(1))
        .expect("Valid start");
    let ends_at = starts_at
        .checked_add(Duration::from_hours(4))
        .expect("Valid end");

    let params = CreateEventParams {
        profile_id: 1,
        name: "Invalid".to_string(),
        venue: "Venue".to_string(),
        starts_at,
        ends_at,
        sale_start: now,
        sale_end: starts_at,
        min_tier: 0,
        requires_verification: false,
        max_tickets_per_fan: 1,
        price: Amount::from_ccd(1),
        capacity: 0,
        resale_allowed: false,
        resale_cap_bps: 0,
        transferable: false,
        metadata_url: "https://example.com/events/invalid".to_string(),
    };
    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createEvent",
        params,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::InvalidCapacity)
    );

    let params = CreateEventParams {
        profile_id: 1,
        name: "Invalid".to_string(),
        venue: "Venue".to_string(),
        starts_at,
        ends_at,
        sale_start: starts_at,
        sale_end: now,
        min_tier: 0,
        requires_verification: false,
        max_tickets_per_fan: 1,
        price: Amount::from_ccd(1),
        capacity: 1,
        resale_allowed: false,
        resale_cap_bps: 0,
        transferable: false,
        metadata_url: "https://example.com/events/invalid".to_string(),
    };
    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        CREATOR,
        CREATOR_ADDR,
        "createEvent",
        params,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::InvalidTimeWindow)
    );

    let params = CreateEventParams {
        profile_id: 1,
        name: "Unauthorized".to_string(),
        venue: "Venue".to_string(),
        starts_at,
        ends_at,
        sale_start: now,
        sale_end: starts_at,
        min_tier: 0,
        requires_verification: false,
        max_tickets_per_fan: 1,
        price: Amount::from_ccd(1),
        capacity: 1,
        resale_allowed: false,
        resale_cap_bps: 0,
        transferable: false,
        metadata_url: "https://example.com/events/unauthorized".to_string(),
    };
    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "createEvent",
        params,
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::NotProfileOwner)
    );
}

#[test]
fn test_buy_for_checks_fan_gates_not_payer_gates() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    verify_fan(&mut chain, registry, FAN);
    verify_fan(&mut chain, registry, OTHER);
    subscribe(&mut chain, membership, FAN, FAN_ADDR);

    let event_id = create_event(
        &mut chain,
        ticketing,
        true,
        1,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
    );

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyTicketsFor",
        BuyTicketsForParams {
            fan: OTHER,
            event_id,
            quantity: 1,
        },
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SubscriptionRequired)
    );

    subscribe(&mut chain, membership, OTHER, OTHER_ADDR);
    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "buyTicketsFor",
        BuyTicketsForParams {
            fan: OTHER,
            event_id,
            quantity: 1,
        },
        Amount::from_ccd(10),
    );
    assert_eq!(get_ticket(&chain, ticketing, 0).owner, OTHER_ADDR);
}

#[test]
fn test_resale_switch_and_cancel_listing() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);

    let no_resale_event = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        true,
        false,
        0,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        no_resale_event,
        1,
        Amount::from_ccd(10),
    );
    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "resellTicket",
        ResellTicketParams {
            ticket_id: ticket_id(0),
            price: Amount::from_ccd(10),
        },
        Amount::zero(),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::ResaleNotAllowed)
    );

    let resale_event = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        true,
        true,
        1_000,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        resale_event,
        1,
        Amount::from_ccd(10),
    );
    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "resellTicket",
        ResellTicketParams {
            ticket_id: ticket_id(1),
            price: Amount::from_ccd(11),
        },
        Amount::zero(),
    );
    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "cancelListing",
        ScanTicketParams {
            ticket_id: ticket_id(1),
        },
        Amount::zero(),
    );
    let listing: Option<Listing> = view(
        &chain,
        ticketing,
        TICKETING_CONTRACT,
        "getListing",
        ticket_id(1),
    );
    assert!(listing.is_none());

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyResale",
        BuyResaleParams {
            ticket_id: ticket_id(1),
        },
        Amount::from_ccd(11),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::ListingNotFound)
    );
}

#[test]
fn test_resale_respects_fan_gates() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    verify_fan(&mut chain, registry, FAN);
    subscribe(&mut chain, membership, FAN, FAN_ADDR);

    let event_id = create_event(
        &mut chain,
        ticketing,
        true,
        1,
        Amount::from_ccd(10),
        2,
        2,
        true,
        true,
        1_000,
    );
    buy(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        FAN,
        FAN_ADDR,
        "resellTicket",
        ResellTicketParams {
            ticket_id: ticket_id(0),
            price: Amount::from_ccd(11),
        },
        Amount::zero(),
    );

    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyResale",
        BuyResaleParams {
            ticket_id: ticket_id(0),
        },
        Amount::from_ccd(11),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::FanNotVerified)
    );

    verify_fan(&mut chain, registry, OTHER);
    let error = update_error(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyResale",
        BuyResaleParams {
            ticket_id: ticket_id(0),
        },
        Amount::from_ccd(11),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::SubscriptionRequired)
    );

    subscribe(&mut chain, membership, OTHER, OTHER_ADDR);
    update(
        &mut chain,
        ticketing,
        TICKETING_CONTRACT,
        OTHER,
        OTHER_ADDR,
        "buyResale",
        BuyResaleParams {
            ticket_id: ticket_id(0),
        },
        Amount::from_ccd(11),
    );
    assert_eq!(get_ticket(&chain, ticketing, 0).owner, OTHER_ADDR);
}

#[test]
fn test_revoked_profile_blocks_ticket_sales() {
    let (mut chain, registry, membership, ticketing) = setup();
    create_profile(&mut chain, registry);
    set_tier(&mut chain, membership);
    let event_id = create_event(
        &mut chain,
        ticketing,
        false,
        0,
        Amount::from_ccd(10),
        2,
        1,
        false,
        false,
        0,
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

    let error = buy_error(
        &mut chain,
        ticketing,
        FAN,
        FAN_ADDR,
        event_id,
        1,
        Amount::from_ccd(10),
    );
    assert_eq!(
        error,
        ContractError::Custom(CustomContractError::ProfileNotVerified)
    );
}
