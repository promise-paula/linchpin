//! Linchpin guard: call a contract only while it still runs the code you reviewed.
//!
//! A contract's owner can replace its code between the moment you review it and
//! the moment your transaction lands. The guard compares the target's code hash
//! with the hash you reviewed and makes the call in the same transaction, so
//! there is no gap in which the code can change.
//!
//! It holds no funds, stores nothing and has no owner. Its own code contains no
//! way to replace itself.
#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, panic_with_error, Address, BytesN, Env, Executable,
    Symbol, Val, Vec,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The target no longer runs the code hash the caller reviewed.
    CodeChanged = 1,
    /// The target is an account, a built-in asset contract, or does not exist.
    NoReplaceableCode = 2,
}

#[contract]
pub struct Guard;

#[contractimpl]
impl Guard {
    /// Calls `func` on `target` with `args`, only if `target` runs `reviewed`.
    ///
    /// `caller` authorizes the whole call, including anything `target` asks of
    /// them, under this one invocation. A signature given here cannot be reused
    /// to reach `target` without the check.
    pub fn call(
        env: Env,
        caller: Address,
        target: Address,
        reviewed: BytesN<32>,
        func: Symbol,
        args: Vec<Val>,
    ) -> Val {
        caller.require_auth();
        if Self::code_of(env.clone(), target.clone()) != reviewed {
            panic_with_error!(&env, Error::CodeChanged);
        }
        env.invoke_contract(&target, &func, args)
    }

    /// The hash of the code `target` runs right now.
    pub fn code_of(env: Env, target: Address) -> BytesN<32> {
        match target.executable() {
            Some(Executable::Wasm(hash)) => hash,
            _ => panic_with_error!(&env, Error::NoReplaceableCode),
        }
    }
}

#[cfg(test)]
mod test;
