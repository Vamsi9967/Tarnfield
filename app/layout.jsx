// One typeface for the whole UI, only the weights we use.
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "./globals.css";
import { StoreProvider } from "@/lib/store";

export const metadata = { title: "Tarnfield", description: "Agents get the file ready. A person decides." };

export default function Layout({ children }) {
  return (
    <html lang="en">
      {/*
        suppressHydrationWarning is here for one reason: browser extensions.
        Several of them (ColorZilla, Grammarly, password managers) add their own
        attribute to <body> before React loads, so React finds a body that does
        not match the one the server sent and warns in the console.

        Nothing of ours is different between server and browser. This silences
        the warning for this one element's attributes only - a real mismatch
        inside the page would still be reported.
      */}
      <body suppressHydrationWarning>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
