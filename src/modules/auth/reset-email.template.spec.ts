import { buildResetEmail } from './reset-email.template';

describe('buildResetEmail', () => {
  it('incluye nombre, enlace y vigencia, escapando HTML', () => {
    const e = buildResetEmail('<Ana>', 'https://x/#reset?token=a&b', 60);
    expect(e.subject).toContain('Restablece tu contraseña');
    expect(e.html).toContain('&lt;Ana&gt;');
    expect(e.html).not.toContain('<Ana>');
    expect(e.html).toContain('href="https://x/#reset?token=a&amp;b"');
    expect(e.html).toContain('60 minutos');
    expect(e.text).toContain('https://x/#reset?token=a&b');
  });
});
