import { detectConcordiumProvider, EventType } from "@concordium/browser-wallet-api-helpers";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "encore.wallet.account";
const EXPECTED_NETWORK = (import.meta.env.VITE_CONCORDIUM_NETWORK ?? "testnet").toLowerCase();
const TESTNET_GENESIS_PREFIX = "4221332d34e1694168c2a0c0b3fd0f27";
const MAINNET_GENESIS_PREFIX = "9dd9ca4d19e9393877d2c44b70f89acb";

const WalletContext = createContext(null);

export function shortAddress(address) {
  if (!address) return "";
  return address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-5)}` : address;
}

export function networkForChain(chain) {
  if (!chain) return null;
  const hash = chain.toLowerCase();
  if (hash.startsWith(TESTNET_GENESIS_PREFIX)) return "testnet";
  if (hash.startsWith(MAINNET_GENESIS_PREFIX)) return "mainnet";
  return "custom";
}

function persistAccount(account) {
  try {
    if (account) window.localStorage.setItem(STORAGE_KEY, account);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function WalletProvider({ children }) {
  const [provider, setProvider] = useState(null);
  const [account, setAccount] = useState(null);
  const [chain, setChain] = useState(null);
  const [network, setNetwork] = useState(null);
  const [hasWallet, setHasWallet] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);

  const readWalletState = useCallback(async (api) => {
    const [selectedAccount, selectedChain] = await Promise.all([
      api.getMostRecentlySelectedAccount().catch(() => undefined),
      api.getSelectedChain().catch(() => undefined),
    ]);

    setChain(selectedChain ?? null);
    setNetwork(networkForChain(selectedChain));
    setAccount(selectedAccount ?? null);
    persistAccount(selectedAccount ?? null);
    return selectedAccount ?? null;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const injected = window.concordium;
    if (!injected) {
      setIsLoading(false);
      return;
    }

    setProvider(injected);
    setHasWallet(true);
    readWalletState(injected)
      .catch(() => setError("Could not read the wallet state. Unlock the wallet and try again."))
      .finally(() => setIsLoading(false));
  }, [readWalletState]);

  useEffect(() => {
    if (!provider) return;

    const onAccountChanged = (next) => {
      setAccount(next);
      persistAccount(next);
      setError(null);
    };
    const onAccountDisconnected = () => {
      setAccount(null);
      persistAccount(null);
    };
    const onChainChanged = (next) => {
      setChain(next);
      setNetwork(networkForChain(next));
    };

    provider.on(EventType.AccountChanged, onAccountChanged);
    provider.on(EventType.AccountDisconnected, onAccountDisconnected);
    provider.on(EventType.ChainChanged, onChainChanged);

    return () => {
      provider.removeListener(EventType.AccountChanged, onAccountChanged);
      provider.removeListener(EventType.AccountDisconnected, onAccountDisconnected);
      provider.removeListener(EventType.ChainChanged, onChainChanged);
    };
  }, [provider]);

  const connect = useCallback(async () => {
    setError(null);
    setIsConnecting(true);

    try {
      const api = provider ?? (await detectConcordiumProvider(3000));
      setProvider(api);
      setHasWallet(true);

      const accounts =
        typeof api.requestAccounts === "function" ? await api.requestAccounts() : [await api.connect()];
      const next =
        accounts?.find(Boolean) ??
        (typeof api.getMostRecentlySelectedAccount === "function"
          ? await api.getMostRecentlySelectedAccount()
          : undefined);
      if (!next) throw new Error("No account was selected in the wallet.");

      const selectedChain =
        typeof api.getSelectedChain === "function" ? await api.getSelectedChain().catch(() => undefined) : undefined;
      setAccount(next);
      setChain(selectedChain ?? null);
      setNetwork(networkForChain(selectedChain));
      persistAccount(next);
      return next;
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Concordium wallet not detected. Install the browser wallet and try again.";
      setError(message);
      return null;
    } finally {
      setIsConnecting(false);
    }
  }, [provider]);

  const disconnect = useCallback(() => {
    setAccount(null);
    setError(null);
    persistAccount(null);
  }, []);

  const refreshChain = useCallback(async () => {
    if (!provider || typeof provider.getSelectedChain !== "function") return null;
    const selectedChain = await provider.getSelectedChain().catch(() => null);
    setChain(selectedChain ?? null);
    setNetwork(networkForChain(selectedChain));
    return selectedChain ?? null;
  }, [provider]);

  const requestNetworkSwitch = useCallback(
    async (target = EXPECTED_NETWORK) => {
      if (!provider) return { supported: false, chain: null };
      const switcher =
        provider.requestNetworkChange ?? provider.switchNetwork ?? provider.changeNetwork ?? provider.selectNetwork;
      if (typeof switcher !== "function") return { supported: false, chain: null };
      await switcher.call(provider, target);
      const selectedChain = await refreshChain();
      return { supported: true, chain: selectedChain };
    },
    [provider, refreshChain],
  );

  const value = useMemo(
    () => ({
      account,
      shortAccount: shortAddress(account),
      isConnected: Boolean(account),
      isLoading,
      isConnecting,
      hasWallet,
      provider,
      chain,
      network,
      expectedNetwork: EXPECTED_NETWORK,
      isExpectedNetwork: !chain || network === EXPECTED_NETWORK,
      error,
      connect,
      disconnect,
      refreshChain,
      requestNetworkSwitch,
    }),
    [
      account,
      isLoading,
      isConnecting,
      hasWallet,
      provider,
      chain,
      network,
      error,
      connect,
      disconnect,
      refreshChain,
      requestNetworkSwitch,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used within <WalletProvider>");
  return context;
}
