import dns from 'node:dns';
import { MongoClient } from 'mongodb';

const fallbackServers = ['1.1.1.1', '8.8.8.8'];
const dnsErrors = new Set(['ECONNREFUSED', 'ETIMEOUT', 'ETIMEDOUT', 'ESERVFAIL', 'ENOTFOUND', 'ENODATA', 'EAI_AGAIN']);

function isDnsError(error) {
  return dnsErrors.has(error?.code) && /^query(Srv|Txt)$/i.test(error?.syscall || '');
}

function applyDnsServers(servers) {
  if (servers.length && servers.join(',') !== dns.getServers().join(',')) {
    // Changes only this Node process, never the computer's DNS settings.
    dns.setServers(servers);
  }
}

export async function connectMongo(uri) {
  const configured = process.env.MONGODB_DNS_SERVERS?.split(',').map((server) => server.trim()).filter(Boolean) || [];
  applyDnsServers(configured);
  const attempts = [null];
  if (process.env.NODE_ENV !== 'production' && uri.startsWith('mongodb+srv://')) {
    // Try each resolver separately so an unreachable first resolver cannot mask the second.
    attempts.push(...fallbackServers.filter((server) => dns.getServers().join(',') !== server));
  }

  for (let index = 0; ; index++) {
    const server = attempts[index];
    if (server) applyDnsServers([server]);
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.close().catch(() => {});
      if (!isDnsError(error) || index === attempts.length - 1) throw error;
      console.warn('[MongoDB] DNS lookup failed; retrying with a fallback DNS resolver.');
    }
  }
}
