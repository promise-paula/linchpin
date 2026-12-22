use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient};

fn setup() -> (
    Env,
    VaultClient<'static>,
    Address,
    token::TokenClient<'static>,
) {
    let env = Env::default();
    env.mock_all_auths();
    let issuer = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(issuer).address();
    let admin = Address::generate(&env);
    let id = env.register(Vault, (admin, asset.clone()));
    let user = Address::generate(&env);
    StellarAssetClient::new(&env, &asset).mint(&user, &1_000);
    let vault = VaultClient::new(&env, &id);
    let token = token::TokenClient::new(&env, &asset);
    (env, vault, user, token)
}

#[test]
fn deposits_come_back() {
    let (_, vault, user, token) = setup();
    assert_eq!(vault.deposit(&user, &400), 400);
    assert_eq!(token.balance(&vault.address), 400);
    assert_eq!(vault.withdraw(&user, &150), 250);
    assert_eq!(token.balance(&user), 750);
}

#[test]
fn refuses_overdraw_and_non_positive_amounts() {
    let (env, vault, user, _) = setup();
    vault.deposit(&user, &10);
    assert_eq!(
        vault.try_withdraw(&user, &11),
        Err(Ok(Error::BalanceTooLow.into()))
    );
    assert_eq!(
        vault.try_deposit(&user, &0),
        Err(Ok(Error::AmountNotPositive.into()))
    );
    let stranger = Address::generate(&env);
    assert!(vault.try_withdraw(&stranger, &1).is_err());
}

#[test]
fn only_the_admin_can_replace_the_code() {
    let (env, vault, _, _) = setup();
    env.set_auths(&[]);
    assert!(vault
        .try_upgrade(&BytesN::from_array(&env, &[0; 32]))
        .is_err());
}
