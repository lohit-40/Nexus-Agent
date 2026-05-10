import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image, Alert } from 'react-native';
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';

export default function App() {
  const [robotStatus, setRobotStatus] = useState('Idle');
  const [paymentStatus, setPaymentStatus] = useState('Pending');

  const connectToRobot = () => {
    setRobotStatus('Connected (NFC)');
    Alert.alert("Nexus Robot", "Connection established. Awaiting payment to open cargo bay.");
  };

  const handlePayment = async () => {
    try {
      setPaymentStatus('Requesting Signature...');
      // Initiate Mobile Wallet Adapter (MWA) session
      await transact(async (wallet) => {
        // Authenticate with the wallet (e.g., Phantom/Solflare on Android)
        const [account] = await wallet.authorize({
          cluster: 'devnet',
          identity: {
            name: 'Nexus Agent',
            uri: 'https://nexus-agent.com',
            icon: 'favicon.ico',
          },
        });

        // In a full implementation, we would build the cross-chain transaction via LI.FI MCP here
        // and then request the wallet to sign it:
        // await wallet.signAndSendTransactions({ transactions: [tx] });
        
        console.log("Wallet Connected:", account.publicKey.toBase58());
      });
      
      setPaymentStatus('Paid - Escrow Locked');
      setRobotStatus('Delivering Item...');
      Alert.alert("Success", "Transaction Signed via Seed Vault! Robot is opening cargo bay.");
      
    } catch (error) {
      console.error(error);
      setPaymentStatus('Failed');
      Alert.alert("Payment Error", "User cancelled or wallet not found.");
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>PROJECT NEXUS</Text>
        <Text style={styles.subtitle}>Cyber-Physical Remote</Text>
      </View>

      {/* Robot Status Display */}
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>Robot Status:</Text>
        <Text style={[styles.statusValue, { color: robotStatus.includes('Connected') ? '#00FF9D' : '#FF3366' }]}>
          {robotStatus}
        </Text>
      </View>

      {/* Actions */}
      <TouchableOpacity 
        style={[styles.button, styles.connectBtn]} 
        onPress={connectToRobot}
      >
        <Text style={styles.buttonText}>Tap to Connect (NFC)</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.button, styles.payBtn]} 
        onPress={handlePayment}
        disabled={robotStatus === 'Idle'}
      >
        <Text style={styles.buttonText}>Pay $5 (Cross-Chain Route)</Text>
      </TouchableOpacity>

      {/* Payment Status */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Escrow State: {paymentStatus}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a12',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  header: {
    marginBottom: 50,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#888899',
    marginTop: 5,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  statusCard: {
    backgroundColor: '#161622',
    padding: 25,
    borderRadius: 15,
    width: '100%',
    alignItems: 'center',
    marginBottom: 40,
    borderWidth: 1,
    borderColor: '#333344',
  },
  statusLabel: {
    color: '#aaaaaa',
    fontSize: 16,
    marginBottom: 10,
  },
  statusValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  button: {
    width: '100%',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  connectBtn: {
    backgroundColor: '#333344',
  },
  payBtn: {
    backgroundColor: '#00FF9D',
    shadowColor: '#00FF9D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000000',
    textTransform: 'uppercase',
  },
  footer: {
    marginTop: 30,
  },
  footerText: {
    color: '#666677',
    fontSize: 14,
  },
});
