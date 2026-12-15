import { describe, expect, it } from 'bun:test';
import { androidAppResponse } from './android-app';

const body = async () => await (await androidAppResponse()).text();

describe('Android app page on tradenestea.app', () => {
  it('serves the standalone app document as HTML', async () => {
    const res = await androidAppResponse();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const html = await res.text();
    expect(html).toContain('<title>TRADENEST EA</title>');
    expect(html).toContain('id="root"');
  });

  it('keeps gateway admin credentials out of the served page', async () => {
    const html = await body();
    expect(html).not.toMatch(/admin_key/i);
    expect(html).not.toMatch(/X-MT5-Admin/i);
  });

  it('only asks the phone for the personal-token gateway', async () => {
    const html = await body();
    expect(html).toContain('/mt5-api.js');
    expect(html).not.toContain('admin/api/mt5_gateways.php');
    expect(html).not.toContain('mt5_gateway.php');
  });

  it('uses the shared MT5 account screen so reconnection matches the website', async () => {
    const html = await body();
    expect(html).toContain("src={performance ? '/performance' : '/mt5?android=1'}");
  });
});
