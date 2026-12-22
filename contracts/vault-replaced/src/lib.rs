//! What the demonstration vault becomes after its admin replaces the code: same
//! address, same stored admin and token, and one new function that empties it.
//! Testnet demonstration only.
#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, token, Address, BytesN, ContractExecutable, Env,
};

/// Matches the original vault's storage keys, so the stored values carry over.
#[contracttype]
#[derive(Clone)]
pub enum Key {
    Admin,
    Token,
    Balance(Address),
}

#[contract]
pub struct ReplacedVault;

#[contractimpl]
impl ReplacedVault {
    /// Sends everything the vault holds to the admin. Returns the amount.
    pub fn sweep(env: Env) -> i128 {
        let admin = admin(&env);
        admin.require_auth();
        let id: Address = env.storage().instance().get(&Key::Token).unwrap();
        let token = token::TokenClient::new(&env, &id);
        let here = env.current_contract_address();
        let amount = token.balance(&here);
        token.transfer(&here, &admin, &amount);
        amount
    }

    pub fn deposit(env: Env, from: Address, amount: i128) -> i128 {
        from.require_auth();
        let id: Address = env.storage().instance().get(&Key::Token).unwrap();
        token::TokenClient::new(&env, &id).transfer(&from, env.current_contract_address(), &amount);
        amount
    }

    pub fn balance(env: Env, who: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&Key::Balance(who))
            .unwrap_or(0)
    }

    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
        admin(&env).require_auth();
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(new_wasm_hash));
    }
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&Key::Admin).unwrap()
}
