import { A } from "@solidjs/router";

export default function NotFound() {
  return (
    <main class="flex flex-col text-center items-center mx-auto p-4 gap-4 h-full py-24">
      <div class="text-4xl font-bold uppercase">404</div>
      <span class="text-lg font-bold uppercase">Protocol Not Found</span>
      <A href="/" class="text-black w-32 border hover:text-white hover:bg-black p-2">
        Return Home
      </A>
    </main>
  );
}
