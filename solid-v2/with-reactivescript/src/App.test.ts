import { createApp } from '@reactivescript/runtime';
import { flush } from 'solid-js';
import { afterEach, describe, expect, test } from 'vitest';
import main from './App.rx';

const disposers: (() => void)[] = [];

function mount(path = '/') {
  // The router reads the URL when it mounts.
  window.history.replaceState(null, '', path);
  const root = document.createElement('div');
  document.body.append(root);
  const app = createApp({ root });
  disposers.push(app.mount(main(app)));
  const button = (label: RegExp) =>
    [...root.querySelectorAll('button')].find((b) =>
      label.test(b.textContent ?? ''),
    )!;
  const link = (label: string) =>
    [...root.querySelectorAll('a')].find((a) => a.textContent === label)!;
  return { root, button, link };
}

afterEach(() => {
  disposers.splice(0).forEach((dispose) => dispose());
  document.body.innerHTML = '';
});

describe('<App />', () => {
  test('the counter increments and reaches its milestone', () => {
    const { root, button } = mount();
    expect(button(/Clicks/)).toHaveTextContent('Clicks: 0');
    // Solid batches updates; flush() applies each click before the next.
    for (let i = 0; i < 5; i++) {
      button(/Clicks/).click();
      flush();
    }
    expect(button(/Clicks/)).toHaveTextContent('Clicks: 5');
    expect(root).toHaveTextContent('Milestone reached: 5 clicks!');
  });

  test('the guestbook lists signatures', () => {
    const { root, button } = mount();
    expect(root).toHaveTextContent('No signatures yet');
    button(/Sign/).click();
    flush();
    button(/Sign/).click();
    flush();
    expect(root).not.toHaveTextContent('No signatures yet');
    expect(
      [...root.querySelectorAll('li.entry')].map((li) => li.textContent),
    ).toEqual(['Ada', 'Grace']);
  });

  test('links navigate between pages without a reload', async () => {
    const { root, link } = mount();
    expect(root).toHaveTextContent('Hello ReactiveScript!');
    link('Users').click();
    await expect.poll(() => root.textContent).toContain('Ada Lovelace');
    expect(window.location.pathname).toBe('/users/1');
    expect(root).not.toHaveTextContent('Hello ReactiveScript!');
    link('Home').click();
    await expect
      .poll(() => root.textContent)
      .toContain('Hello ReactiveScript!');
    expect(window.location.pathname).toBe('/');
  });

  test('a user page follows its route param, then shows a failure in its errored region', async () => {
    const { root, link } = mount('/users/1');
    expect(root).toHaveTextContent('Loading…');
    await expect.poll(() => root.textContent).toContain('Ada Lovelace');
    link('User 2').click();
    await expect.poll(() => root.textContent).toContain('Grace Hopper');
    expect(root).not.toHaveTextContent('Ada Lovelace');
    link('User 4').click();
    await expect.poll(() => root.textContent).toContain('No user with id 4');
  });

  test('an unknown URL shows the not-found page', () => {
    const { root } = mount('/nope');
    expect(root).toHaveTextContent('Page not found');
  });
});
