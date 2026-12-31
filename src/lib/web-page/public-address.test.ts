import { expect, it } from "vitest";
import { isPublicAddress } from "./public-address";

it.each(["8.8.8.8", "172.15.0.1", "172.32.0.1", "192.169.0.1", "2606:4700::1111"])(
  "allows %s",
  (address) => expect(isPublicAddress(address)).toBe(true),
);

it.each([
  "0.0.0.0",
  "10.0.0.1",
  "100.100.100.200",
  "127.0.0.1",
  // Where hosting providers keep a server's passwords.
  "169.254.169.254",
  "168.63.129.16",
  "172.16.0.1",
  "172.31.255.255",
  "192.168.1.1",
  "224.0.0.1",
  "255.255.255.255",
  "::",
  "::1",
  "fe80::1",
  "fe80::1%eth0",
  "fd00:ec2::254",
  "ff02::1",
  // Private IPv4 addresses inside IPv6 ones.
  "::ffff:127.0.0.1",
  "::ffff:7f00:1",
  "64:ff9b::7f00:1",
  "2002:7f00:1::",
  "2001:0:7f00:1::",
  "localhost",
  "",
])("refuses %s", (address) => expect(isPublicAddress(address)).toBe(false));
