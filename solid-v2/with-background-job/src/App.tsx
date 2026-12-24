import { createSignal, Show } from 'solid-js';
import './App.css';

export default function App() {
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal('');
  const [download, setDownload] = createSignal('');

  async function submit(form: HTMLFormElement) {
    const month = new FormData(form).get('month');
    const path = `/export?month=${encodeURIComponent(String(month))}`;
    setBusy(true);
    setDownload('');
    setMessage('Checking the saved request…');
    try {
      const response = await fetch(path, { method: 'POST' });
      if (response.status === 202) {
        setMessage(
          `${month} is pending. Run pnpm worker in another terminal, then check again.`,
        );
      } else if (response.status === 200) {
        const { rows } = await response.json();
        setMessage(`${month} is ready. ${rows} rows.`);
        setDownload(path);
      } else {
        throw new Error();
      }
    } catch {
      setMessage(
        'Could not check the request. Check setup and cookies, then retry the same month.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Monthly CSV export</h1>
      <p>
        First run? In the project root, run <code>pnpm setup:worker</code> once.
      </p>
      <p>
        Save a request for 100,000 sample rows. Check the same month in this
        browser to pick up the result.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(event.currentTarget);
        }}
      >
        <label>
          Report month
          <input
            name="month"
            type="month"
            pattern="[0-9]{4}-(0[1-9]|1[0-2])"
            placeholder="YYYY-MM"
            required
            value="2026-11"
            disabled={busy()}
            onInput={() => {
              setMessage('');
              setDownload('');
            }}
          />
        </label>
        <button disabled={busy()} type="submit">
          Save or check
        </button>
      </form>
      <p role="status">{message()}</p>
      <Show when={download()}>
        <a href={download()}>Download CSV</a>
      </Show>
    </main>
  );
}
