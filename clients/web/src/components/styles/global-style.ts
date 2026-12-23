import { createGlobalStyle } from "styled-components";
import { normalize } from "styled-normalize";
import { SANS } from "./fonts";

const GlobalStyle = createGlobalStyle`
  ${normalize}

  *, ::before, ::after {
    box-sizing: border-box;
    border-width: 0;
    border-style: solid;
    border-color: currentColor;
  }

  blockquote, dl, dd, h1, h2, h3,
  h4, h5, h6, hr, figure, p, pre {
    margin: 0;
  }

  h1, h2, h3, h4, h5, h6 {
    font-size: inherit;
    font-weight: inherit;
    text-wrap: balance;
  }

  img, svg, video, canvas, audio,
  iframe, embed, object {
    display: block;
  }

  html, body {
    height: 100%;
  }

  /* Native checkboxes, menus and pickers. */
  html {
    color-scheme: ${({ theme }) => (theme.name === "light" ? "light" : "dark")};
  }

  body {
    font-family: ${SANS};
    font-size: 15px;
    font-weight: 400;
    line-height: 1.55;
    font-variant-ligatures: none;
    background-color: ${({ theme }) => theme.colors.body};
    color: ${({ theme }) => theme.colors.text[100]};
    overflow: hidden;
    transition: background-color 200ms ease, color 200ms ease;
  }

  ::selection {
    background: color-mix(in srgb, ${({ theme }) => theme.colors.primary} 30%, transparent);
  }

  /* ===== Scrollbar ===== */
  * {
    scrollbar-width: thin;
    scrollbar-color: ${({ theme }) => theme.colors.scrollHandle} transparent;
  }
  ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: ${({ theme }) => theme.colors.scrollHandle};
    border: 3px solid transparent;
    border-radius: 999px;
    background-clip: padding-box;
  }
  ::-webkit-scrollbar-thumb:hover {
    background-color: ${({ theme }) => theme.colors.scrollHandleHover};
  }

  /* Text fields, also without a type attribute. :where() keeps these rules
     weaker than a component's own styles. */
  input:where(:not([type]), [type=text]), textarea {
    font: inherit;
    background: transparent;
    color: ${({ theme }) => theme.colors.text[100]};
    caret-color: ${({ theme }) => theme.colors.primary};
  }
  input:where(:not([type]), [type=text])::placeholder, textarea::placeholder {
    color: ${({ theme }) => theme.colors.text[300]};
    opacity: 1;
  }

  button {
    font: inherit;
    color: inherit;
    background: none;
    cursor: pointer;
  }

  :focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
    outline-offset: 2px;
  }
  /* The box around a text field shows its focus. */
  input:where(:not([type]), [type=text]):focus-visible, textarea:focus-visible {
    outline: none;
  }

  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after {
      transition: none !important;
      animation: none !important;
    }
  }

  .sr-only {
    position: absolute;
    left: -10000px;
    top: auto;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
`;

export default GlobalStyle;
