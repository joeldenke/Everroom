import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { SCARVES, scarfColour } from './look';
import Picker from './Picker.svelte';

// the 3D preview is drawn in the end-to-end tests; here only the choosing is tested, without WebGL's shader compiles
vi.mock('./preview.js', () => ({
	mountPreview: () => ({ show: () => Promise.resolve(), dispose: () => undefined }),
}));

const hex = (rgb: string): string =>
	'#' +
	(rgb.match(/\d+/g) ?? [])
		.slice(0, 3)
		.map((n) => Number(n).toString(16).padStart(2, '0'))
		.join('');

describe('Picker', () => {
	it('shows each scarf in the colour the world knits it in', async () => {
		const { container } = await render(Picker, {
			look: { animal: 'fox', scarf: 'moss' },
			confirm: 'Klar',
			kept: true,
			onchoose: () => undefined,
		});
		for (const scarf of SCARVES) {
			const swatch = container.querySelector(`.swatch.${scarf}`);
			expect(swatch, scarf).not.toBeNull();
			if (swatch) expect(hex(getComputedStyle(swatch).backgroundColor), scarf).toBe(scarfColour(scarf));
		}
	});

	it('hands back what the guest chose, and only when confirmed', async () => {
		const onchoose = vi.fn();
		const oncancel = vi.fn();
		await render(Picker, {
			look: { animal: 'fox', scarf: 'moss' },
			confirm: 'Klar',
			kept: true,
			onchoose,
			oncancel,
		});
		await page.getByRole('radio', { name: 'Hare' }).click();
		await page.getByRole('radio', { name: 'Linne' }).click();
		expect(onchoose).not.toHaveBeenCalled();
		await page.getByRole('button', { name: 'Klar' }).click();
		expect(onchoose).toHaveBeenCalledWith({ animal: 'hare', scarf: 'linen' });
		await page.getByRole('button', { name: 'Avbryt' }).click();
		expect(oncancel).toHaveBeenCalledOnce();
	});

	it('gives every choice a touch target of at least 44 px', async () => {
		const { container } = await render(Picker, {
			look: { animal: 'fox', scarf: 'moss' },
			confirm: 'Klar',
			kept: false,
			onchoose: () => undefined,
		});
		for (const el of container.querySelectorAll('label, button')) {
			const r = el.getBoundingClientRect();
			expect(r.height, el.textContent).toBeGreaterThanOrEqual(44);
			expect(r.width, el.textContent).toBeGreaterThanOrEqual(44);
		}
		await expect.element(page.getByText(/Den här webbläsaren sparar inte ditt val/)).toBeVisible();
	});
});
