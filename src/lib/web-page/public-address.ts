import { BlockList, isIPv4, isIPv6 } from "node:net";

// From IANA's lists of special-purpose addresses.
const SPECIAL_IPV4 = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/3",
  // Not on the lists: the internal service of Microsoft's cloud.
  "168.63.129.16/32",
];
// Only this part of IPv6 is in use for public addresses.
const PUBLIC_IPV6 = ["2000::/3"];
// Some of these carry an IPv4 address inside, which could be private.
const SPECIAL_IPV6 = ["2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20"];

function toBlockList(ranges: string[], type: "ipv4" | "ipv6"): BlockList {
  const list = new BlockList();
  for (const range of ranges) {
    const [address, prefix] = range.split("/");
    list.addSubnet(address, Number(prefix), type);
  }
  return list;
}

const specialIpv4 = toBlockList(SPECIAL_IPV4, "ipv4");
const publicIpv6 = toBlockList(PUBLIC_IPV6, "ipv6");
const specialIpv6 = toBlockList(SPECIAL_IPV6, "ipv6");

/**
 * Whether an IP address is on the public internet, and not on this computer, its
 * network or a hosting provider's internal services.
 */
export function isPublicAddress(address: string): boolean {
  if (isIPv4(address)) return !specialIpv4.check(address, "ipv4");
  if (!isIPv6(address)) return false;
  return (
    publicIpv6.check(address, "ipv6") && !specialIpv6.check(address, "ipv6")
  );
}
