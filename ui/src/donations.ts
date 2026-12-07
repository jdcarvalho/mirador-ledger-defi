// Donation addresses shown in "Support Mirador". Direct to the project's own wallets: no payment
// processor, no server. An entry with an empty address is hidden; with none filled in, every
// donation entry point (menu, sidebar, Preferences) stays hidden too.
//
// These are dedicated donation wallets, separate from any personal funds: they are public.

export interface DonationAddress {
  id: "btc" | "evm";
  /** BIP-21 scheme for the QR code; EVM stays a plain address so the wallet asks for the network. */
  scheme: "bitcoin" | null;
  address: string;
}

export const DONATIONS: DonationAddress[] = [
  { id: "btc", scheme: "bitcoin", address: "bc1qmkdulcy5fx7xe5e8zahd8tm69hpmnncscw0wgr" },
  { id: "evm", scheme: null, address: "0x0007a8eCEEae0702ECf83B232B40a83E2e8a65dD" },
];

export function donationAddresses(list: DonationAddress[] = DONATIONS): DonationAddress[] {
  return list.filter((d) => d.address.trim() !== "");
}

/** Text encoded in the QR code: a payment URI wallets understand. */
export function donationUri(d: DonationAddress): string {
  const a = d.address.trim();
  return d.scheme ? `${d.scheme}:${a}` : a;
}
