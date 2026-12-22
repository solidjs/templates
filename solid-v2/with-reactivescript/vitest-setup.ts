// Registers @testing-library/jest-dom's matchers (toHaveTextContent etc.)
// with vitest's expect, including their types.
import '@testing-library/jest-dom/vitest';

// The router scrolls to the top after a navigation; jsdom does not implement it.
window.scrollTo = () => {};
