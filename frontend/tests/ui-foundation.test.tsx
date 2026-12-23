import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { PasswordInput } from '@/components/ui/PasswordInput';

describe('Frontend UI & Testing Foundation', () => {
  it('toggles Light/Dark theme and updates data-theme attribute & localStorage', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    const toggleButton = screen.getByRole('button', { name: /switch to dark mode/i });
    await user.click(toggleButton);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('storymap-theme')).toBe('dark');
  });

  it('toggles PasswordInput visibility and updates strength rules', async () => {
    const user = userEvent.setup();
    render(<PasswordInput label="Password" showStrengthRules />);

    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');

    const toggleBtn = screen.getByRole('button', { name: /tampilkan password/i });
    await user.click(toggleBtn);
    expect(input.type).toBe('text');

    await user.type(input, 'Abcd123!');
    const rulesList = screen.getByRole('list', { name: /password rules/i });
    const items = rulesList.querySelectorAll('li');
    expect(items).toHaveLength(5);
    items.forEach((item) => {
      expect(item.className).toContain('text-status-success');
    });
  });

  it('renders ConfirmModal and handles confirm, cancel, and Escape key', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmModal
        isOpen
        title="Hapus Cerita"
        description="Aksi ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        confirmVariant="danger"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hapus' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('supports MSW network mocking and fake-indexeddb', async () => {
    const res = await fetch('http://localhost:5000/api/v1/health');
    const json = (await res.json()) as { success: boolean; data: { status: string } };
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('ok');

    const dbName = await new Promise<string>((resolve, reject) => {
      const request = window.indexedDB.open('storymap-test-db', 1);
      request.onsuccess = () => {
        const db = request.result;
        const name = db.name;
        db.close();
        resolve(name);
      };
      request.onerror = () => reject(request.error);
    });
    expect(dbName).toBe('storymap-test-db');
  });
});
