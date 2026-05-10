import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { NexusEscrow } from "../target/types/nexus_escrow";
import { PublicKey, SystemProgram, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { expect } from "chai";

describe("nexus-escrow", () => {
  // Configure the client to use the local cluster.
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.NexusEscrow as Program<NexusEscrow>;

  const owner = provider.wallet;
  const robotHardware = Keypair.generate();
  const depositor = Keypair.generate();
  
  const vaultId = new anchor.BN(1);
  const expectedAmount = new anchor.BN(0.5 * LAMPORTS_PER_SOL); // 0.5 SOL

  let vaultStatePda: PublicKey;
  let vaultStateBump: number;

  before(async () => {
    // Find PDA
    [vaultStatePda, vaultStateBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), owner.publicKey.toBuffer(), vaultId.toArrayLike(Buffer, "le", 8)],
      program.programId
    );

    // Airdrop SOL to depositor for testing
    const sig = await provider.connection.requestAirdrop(depositor.publicKey, 2 * LAMPORTS_PER_SOL);
    await provider.connection.confirmTransaction(sig);
  });

  it("Is initialized!", async () => {
    await program.methods
      .initializeVault(vaultId, expectedAmount)
      .accounts({
        vaultState: vaultStatePda,
        owner: owner.publicKey,
        robotHardware: robotHardware.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const state = await program.account.vaultState.fetch(vaultStatePda);
    expect(state.vaultId.toNumber()).to.equal(1);
    expect(state.expectedAmount.toNumber()).to.equal(0.5 * LAMPORTS_PER_SOL);
    expect(state.isUnlocked).to.be.false;
  });

  it("Accepts partial deposit without unlocking", async () => {
    const partialAmount = new anchor.BN(0.2 * LAMPORTS_PER_SOL);

    await program.methods
      .deposit(partialAmount)
      .accounts({
        vaultState: vaultStatePda,
        depositor: depositor.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([depositor])
      .rpc();

    const state = await program.account.vaultState.fetch(vaultStatePda);
    expect(state.balance.toNumber()).to.equal(0.2 * LAMPORTS_PER_SOL);
    expect(state.isUnlocked).to.be.false; // Should still be locked!
  });

  it("Accepts final deposit and unlocks", async () => {
    const remainingAmount = new anchor.BN(0.3 * LAMPORTS_PER_SOL);

    await program.methods
      .deposit(remainingAmount)
      .accounts({
        vaultState: vaultStatePda,
        depositor: depositor.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([depositor])
      .rpc();

    const state = await program.account.vaultState.fetch(vaultStatePda);
    expect(state.balance.toNumber()).to.equal(0.5 * LAMPORTS_PER_SOL);
    expect(state.isUnlocked).to.be.true; // Now it should be unlocked!
  });

  it("Releases funds to the robot", async () => {
    const initialRobotBalance = await provider.connection.getBalance(robotHardware.publicKey);

    await program.methods
      .releaseFunds()
      .accounts({
        vaultState: vaultStatePda,
        robotHardware: robotHardware.publicKey,
      })
      .signers([robotHardware])
      .rpc();

    const state = await program.account.vaultState.fetch(vaultStatePda);
    expect(state.balance.toNumber()).to.equal(0);
    expect(state.isUnlocked).to.be.false;

    const finalRobotBalance = await provider.connection.getBalance(robotHardware.publicKey);
    expect(finalRobotBalance - initialRobotBalance).to.equal(0.5 * LAMPORTS_PER_SOL);
  });
});
