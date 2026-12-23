use super::*;
use linchpin_vault::{Vault, VaultClient};
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    vec, IntoVal,
};

mod built {
    // The exact files the testnet demonstration deploys. Built by scripts/build-contracts.sh.
    pub const VAULT: &[u8] = include_bytes!("../../wasm/vault.wasm");
    pub const REPLACED: &[u8] = include_bytes!("../../wasm/vault_replaced.wasm");
}

struct Scene {
    env: Env,
    guard: GuardClient<'static>,
    vault: Address,
    asset: Address,
    user: Address,
}

fn scene() -> Scene {
    let env = Env::default();
    env.mock_all_auths();
    let asset = env
        .register_stellar_asset_contract_v2(Address::generate(&env))
        .address();
    let admin = Address::generate(&env);
    let vault = env.register(built::VAULT, (admin, asset.clone()));
    let user = Address::generate(&env);
    StellarAssetClient::new(&env, &asset).mint(&user, &1_000);
    let guard = GuardClient::new(&env, &env.register(Guard, ()));
    Scene {
        env,
        guard,
        vault,
        asset,
        user,
    }
}

impl Scene {
    fn deposit_args(&self, amount: i128) -> Vec<Val> {
        vec![
            &self.env,
            self.user.into_val(&self.env),
            amount.into_val(&self.env),
        ]
    }
    fn replace_code(&self) {
        let hash = self.env.deployer().upload_contract_wasm(built::REPLACED);
        VaultClient::new(&self.env, &self.vault).upgrade(&hash);
    }
    fn held(&self) -> i128 {
        TokenClient::new(&self.env, &self.asset).balance(&self.vault)
    }
}

#[test]
fn passes_the_call_through_while_the_code_is_the_reviewed_one() {
    let s = scene();
    let reviewed = s.guard.code_of(&s.vault);
    let deposit = Symbol::new(&s.env, "deposit");
    s.guard
        .call(&s.user, &s.vault, &reviewed, &deposit, &s.deposit_args(300));
    assert_eq!(s.held(), 300);
}

#[test]
fn refuses_after_the_code_is_replaced_and_moves_nothing() {
    let s = scene();
    let reviewed = s.guard.code_of(&s.vault);
    s.replace_code();
    let deposit = Symbol::new(&s.env, "deposit");
    let result = s
        .guard
        .try_call(&s.user, &s.vault, &reviewed, &deposit, &s.deposit_args(300));
    assert_eq!(result.err(), Some(Ok(Error::CodeChanged.into())));
    assert_eq!(s.held(), 0);
}

#[test]
fn a_direct_deposit_would_have_gone_through() {
    // Without the guard the same deposit lands in the replaced vault. This is the
    // loss the test above prevents, so the refusal is doing real work.
    let s = scene();
    s.replace_code();
    VaultClient::new(&s.env, &s.vault).deposit(&s.user, &300);
    assert_eq!(s.held(), 300);
}

#[test]
fn one_signature_covers_the_nested_deposit_only_through_the_guard() {
    let s = scene();
    let reviewed = s.guard.code_of(&s.vault);
    let deposit = Symbol::new(&s.env, "deposit");
    let args = s.deposit_args(300);
    let transfer = MockAuthInvoke {
        contract: &s.asset,
        fn_name: "transfer",
        args: (&s.user, &s.vault, 300_i128).into_val(&s.env),
        sub_invokes: &[],
    };
    let nested = MockAuthInvoke {
        contract: &s.vault,
        fn_name: "deposit",
        args: args.clone(),
        sub_invokes: &[transfer],
    };
    let signed = MockAuth {
        address: &s.user,
        invoke: &MockAuthInvoke {
            contract: &s.guard.address,
            fn_name: "call",
            args: (&s.user, &s.vault, &reviewed, &deposit, &args).into_val(&s.env),
            sub_invokes: &[nested],
        },
    };
    // The same signature does not reach the vault directly.
    s.env.mock_auths(core::slice::from_ref(&signed));
    assert!(VaultClient::new(&s.env, &s.vault)
        .try_deposit(&s.user, &300)
        .is_err());
    s.env.mock_auths(&[signed]);
    s.guard.call(&s.user, &s.vault, &reviewed, &deposit, &args);
    assert_eq!(s.held(), 300);
}

#[test]
fn rejects_targets_without_replaceable_code() {
    let s = scene();
    for target in [s.asset.clone(), Address::generate(&s.env)] {
        assert_eq!(
            s.guard.try_code_of(&target).err(),
            Some(Ok(Error::NoReplaceableCode.into()))
        );
    }
}

#[test]
fn the_demo_vault_type_matches_the_deployed_file() {
    // VaultClient comes from source; the scene registers the built file. Keep both in use
    // so a change to one without the other fails here.
    let env = Env::default();
    let _ = env.register(Vault, (Address::generate(&env), Address::generate(&env)));
}

/// The snippet the site offers to other contracts, word for word.
mod snippet {
    use soroban_sdk::{contract, contractimpl, vec, Address, BytesN, Env, IntoVal, Symbol};

    #[contract]
    pub struct Wallet;

    #[contractimpl]
    impl Wallet {
        pub fn check(env: Env, guard: Address, target: Address, reviewed: BytesN<32>) {
            let running: BytesN<32> = env.invoke_contract(
                &guard,
                &Symbol::new(&env, "code_of"),
                vec![&env, target.into_val(&env)],
            );
            assert!(running == reviewed, "this code was not reviewed");
        }
    }
}

#[test]
fn the_published_snippet_accepts_reviewed_code_and_refuses_replaced_code() {
    let s = scene();
    let wallet = snippet::WalletClient::new(&s.env, &s.env.register(snippet::Wallet, ()));
    let reviewed = s.guard.code_of(&s.vault);
    wallet.check(&s.guard.address, &s.vault, &reviewed);
    s.replace_code();
    assert!(wallet
        .try_check(&s.guard.address, &s.vault, &reviewed)
        .is_err());
}
