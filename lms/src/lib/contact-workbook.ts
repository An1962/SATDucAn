import { SignJWT, importPKCS8 } from 'jose';
import * as XLSX from 'xlsx';
import { contactTab, normalized } from './roster';

export async function contactWorkbook(id: string) {
  const config = { cache: 'no-store' as const, signal: AbortSignal.timeout(30000) };
  const account = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const pem = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  let res: Response;
  if (account || pem) {
    if (!account || !pem) throw Error('Missing service account');
    const endpoint = 'https://oauth2.googleapis.com/token';
    const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/drive.readonly' })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(account)
      .setAudience(endpoint)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(await importPKCS8(pem.replace(/\\n/g, '\n'), 'RS256'));
    const token = await fetch(endpoint, {
      ...config,
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    if (!token.ok) throw Error('Google authentication failed');
    const data = await token.json();
    res = await fetch(
      'https://www.googleapis.com/drive/v3/files/' +
        encodeURIComponent(id) +
        '/export?mimeType=application%2Fvnd.openxmlformats-officedocument.spreadsheetml.sheet',
      { ...config, headers: { Authorization: 'Bearer ' + data.access_token } },
    );
  } else
    res = await fetch(
      'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(id) + '/export?format=xlsx',
      config,
    );
  if (!res.ok || res.headers.get('content-type')?.includes('text/html')) throw Error('Sheet inaccessible');
  const book = XLSX.read(await res.arrayBuffer(), { type: 'array' });
  function read(parents: boolean) {
    const name = contactTab(book.SheetNames, parents);
    if (!name) throw Error('Missing tab');
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[name], {
      defval: '',
      raw: false,
    });
    const headers =
      XLSX.utils.sheet_to_json<string[]>(book.Sheets[name], { header: 1 })[0]?.map(normalized) || [];
    const any = (keys: string[]) => keys.some((k) => headers.includes(k));
    const phone = any(['sodienthoaihocsinh', 'sodienthoaicuahocsinh', 'phone', 'studentphone', 'sdthocsinh']);
    const email = any(['emailcuahocsinh', 'emailhocsinh', 'studentemail', 'email', 'emailhocvien']);
    if (parents ? !(phone || email) || !any(['emailcuaphuhuynh', 'emailphuhuynh', 'parentemail']) : !email)
      throw Error('Missing headings');
    return { name, rows };
  }
  return { students: read(false), parents: read(true) };
}
