use anchor_lang::prelude::*;

declare_id!("2qmECSDmsHNPhVkP4gA6cwAud1ELottFXYnbZS9UsS4S");

#[program]
pub mod nexus_escrow {
    use super::*;

    /// Initialize a new Escrow Vault PDA to hold funds securely.
    pub fn initialize_vault(ctx: Context<InitializeVault>, vault_id: u64, expected_amount: u64) -> Result<()> {
        let vault_state = &mut ctx.accounts.vault_state;
        vault_state.vault_id = vault_id;
        vault_state.owner = ctx.accounts.owner.key();
        vault_state.robot_hardware = ctx.accounts.robot_hardware.key();
        vault_state.expected_amount = expected_amount;
        vault_state.depositor = None;
        vault_state.is_unlocked = false;
        vault_state.balance = 0;
        
        msg!("Nexus Escrow Vault Initialized! Expecting {} lamports.", expected_amount);
        Ok(())
    }

    /// User (or LI.FI router) deposits funds into the Vault.
    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        let vault_state = &mut ctx.accounts.vault_state;
        
        require!(!vault_state.is_unlocked, EscrowError::AlreadyFunded);

        // Record the depositor so we know who to refund if needed
        if vault_state.depositor.is_none() {
            vault_state.depositor = Some(ctx.accounts.depositor.key());
        } else {
            // Ensure only the original depositor can top up, preventing mixed funds
            require_keys_eq!(vault_state.depositor.unwrap(), ctx.accounts.depositor.key(), EscrowError::InvalidDepositor);
        }

        // Transfer SOL from user to the Vault PDA
        let cpi_context = CpiContext::new(
            ctx.accounts.system_program.to_account_info(), 
            anchor_lang::system_program::Transfer {
                from: ctx.accounts.depositor.to_account_info(),
                to: vault_state.to_account_info(),
            }
        );
        anchor_lang::system_program::transfer(cpi_context, amount)?;
        
        vault_state.balance += amount;

        // Security: Only unlock if the deposited balance meets or exceeds the required price
        if vault_state.balance >= vault_state.expected_amount {
            vault_state.is_unlocked = true; 
            msg!("Target amount reached. Vault Unlocked for Robot!");
        } else {
            msg!("Deposited {}. Still need {} lamports.", amount, vault_state.expected_amount - vault_state.balance);
        }

        Ok(())
    }

    /// The Robot withdraws funds once it completes the physical delivery.
    pub fn release_funds(ctx: Context<ReleaseFunds>) -> Result<()> {
        let vault_state = &mut ctx.accounts.vault_state;
        
        require!(vault_state.is_unlocked, EscrowError::VaultLocked);
        require_keys_eq!(ctx.accounts.robot_hardware.key(), vault_state.robot_hardware, EscrowError::UnauthorizedRobot);

        let amount = vault_state.balance;
        
        // Transfer SOL from Vault PDA to the Robot's wallet
        **vault_state.to_account_info().try_borrow_mut_lamports()? -= amount;
        **ctx.accounts.robot_hardware.to_account_info().try_borrow_mut_lamports()? += amount;
        
        vault_state.balance = 0;
        vault_state.is_unlocked = false;

        msg!("Funds released to Robot Hardware. Delivery complete!");
        Ok(())
    }

    /// Refund the depositor if the robot fails to deliver. 
    /// This closes the PDA and returns the rent to the owner.
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let vault_state = &mut ctx.accounts.vault_state;
        
        require!(vault_state.depositor.is_some(), EscrowError::NoDepositor);
        let depositor_key = vault_state.depositor.unwrap();

        // The caller must be either the owner or the original depositor
        require!(
            ctx.accounts.caller.key() == vault_state.owner || ctx.accounts.caller.key() == depositor_key,
            EscrowError::UnauthorizedRefund
        );

        let amount = vault_state.balance;

        if amount > 0 {
            // Return funds to the depositor
            **vault_state.to_account_info().try_borrow_mut_lamports()? -= amount;
            **ctx.accounts.depositor.to_account_info().try_borrow_mut_lamports()? += amount;
            msg!("Refunded {} lamports to depositor.", amount);
        }

        // Anchor handles closing the account and returning rent to the `owner` automatically
        // because of the `close = owner` constraint in the struct.

        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(vault_id: u64)]
pub struct InitializeVault<'info> {
    #[account(
        init, 
        payer = owner, 
        space = 8 + 8 + 32 + 32 + 33 + 8 + 8 + 1, // Discriminator + ID + Owner + Robot + Option<Depositor> + Expected + Balance + Bool
        seeds = [b"vault", owner.key().as_ref(), &vault_id.to_le_bytes()], 
        bump
    )]
    pub vault_state: Account<'info, VaultState>,
    #[account(mut)]
    pub owner: Signer<'info>,
    /// CHECK: The public key of the physical robot that will receive funds
    pub robot_hardware: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub vault_state: Account<'info, VaultState>,
    #[account(mut)]
    pub depositor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ReleaseFunds<'info> {
    #[account(mut)]
    pub vault_state: Account<'info, VaultState>,
    #[account(mut)]
    pub robot_hardware: Signer<'info>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(
        mut,
        close = owner // When this instruction finishes, the vault is closed and rent is returned to the owner
    )]
    pub vault_state: Account<'info, VaultState>,
    #[account(mut)]
    /// CHECK: We are just returning rent to the owner
    pub owner: UncheckedAccount<'info>,
    #[account(mut)]
    /// CHECK: We are returning the escrowed funds to the depositor
    pub depositor: UncheckedAccount<'info>,
    pub caller: Signer<'info>,
}

#[account]
pub struct VaultState {
    pub vault_id: u64,
    pub owner: Pubkey,
    pub robot_hardware: Pubkey,
    pub depositor: Option<Pubkey>,
    pub expected_amount: u64,
    pub balance: u64,
    pub is_unlocked: bool,
}

#[error_code]
pub enum EscrowError {
    #[msg("The vault is locked. No deposit has been made.")]
    VaultLocked,
    #[msg("Unauthorized physical hardware attempting to withdraw.")]
    UnauthorizedRobot,
    #[msg("Vault is already fully funded.")]
    AlreadyFunded,
    #[msg("Only the original depositor can add more funds.")]
    InvalidDepositor,
    #[msg("No funds have been deposited yet.")]
    NoDepositor,
    #[msg("Only the owner or the depositor can authorize a refund.")]
    UnauthorizedRefund,
}
