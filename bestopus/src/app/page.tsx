import { Suspense } from "react";
import { Closing } from "@/components/closing";
import { Film } from "@/components/film";
import { Header } from "@/components/header";
import { Ledger } from "@/components/ledger";
import { Preview } from "@/components/preview";
import { Stage } from "@/components/stage";

export default function FrontPage() {
  return (
    <>
      <Stage />
      <Header />
      <main>
        <Film />
        <Preview />
        <Suspense fallback={<section id="ledger" className="ledger" />}>
          <Ledger />
        </Suspense>
        <Closing />
      </main>
    </>
  );
}
