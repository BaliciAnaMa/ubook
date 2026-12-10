import assert from 'node:assert/strict';

export const mail = process.env.TEST_MAIL_URL ?? 'http://127.0.0.1:8025';

export async function tokensFor(address, count = 1) {
  const prefix = 'confirma-adresa#token=';
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(`${mail}/api/v1/search?query=${encodeURIComponent('to:' + address)}`);
    assert.equal(response.status, 200);
    const list = await response.json();
    if (list.messages?.length >= count) {
      return Promise.all(list.messages.map(async ({ ID }) => {
        const detail = await fetch(`${mail}/api/v1/message/${ID}`);
        assert.equal(detail.status, 200);
        const message = await detail.json();
        const token = (message.Text ?? message.HTML).split(prefix)[1]?.match(/^[A-Za-z0-9_%.-]+/)?.[0];
        assert.ok(token, 'E-mailul trebuie să conțină linkul de confirmare');
        return decodeURIComponent(token);
      }));
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert.fail('Lipsește mesajul de confirmare din căsuța de test');
}

export async function tokenFor(address) {
  return (await tokensFor(address))[0];
}
