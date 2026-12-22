//! A deliberately ordinary vault: deposits, withdrawals, and an admin who can
//! replace the code. It exists to show what that last power is worth.
//! Testnet demonstration only.
#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, token, Address, BytesN,
    ContractExecutable, Env,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AmountNotPositive = 1,
    BalanceTooLow = 2,
}

#[contracttype]
#[derive(Clone)]
pub enum Key {
    Admin,
    Token,
    Balance(Address),
}

#[contract]
pub struct Vault;

#[contractimpl]
impl Vault {
    pub fn __constructor(env: Env, admin: Address, token: Address) {
        env.storage().instance().set(&Key::Admin, &admin);
        env.storage().instance().set(&Key::Token, &token);
    }

    pub fn deposit(env: Env, from: Address, amount: i128) -> i128 {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, Error::AmountNotPositive);
        }
        let key = Key::Balance(from.clone());
        let balance = Self::balance(env.clone(), from.clone()) + amount;
        env.storage().persistent().set(&key, &balance);
        token(&env).transfer(&from, env.current_contract_address(), &amount);
        balance
    }

    pub fn withdraw(env: Env, to: Address, amount: i128) -> i128 {
        to.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, Error::AmountNotPositive);
        }
        let balance = Self::balance(env.clone(), to.clone()) - amount;
        if balance < 0 {
            panic_with_error!(&env, Error::BalanceTooLow);
        }
        env.storage()
            .persistent()
            .set(&Key::Balance(to.clone()), &balance);
        token(&env).transfer(&env.current_contract_address(), &to, &amount);
        balance
    }

    pub fn balance(env: Env, who: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&Key::Balance(who))
            .unwrap_or(0)
    }

    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
        let admin: Address = env.storage().instance().get(&Key::Admin).unwrap();
        admin.require_auth();
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(new_wasm_hash));
    }
}

fn token(env: &Env) -> token::TokenClient<'_> {
    let id: Address = env.storage().instance().get(&Key::Token).unwrap();
    token::TokenClient::new(env, &id)
}

#[cfg(test)]
mod test;
