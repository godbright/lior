import { getAuth } from "@/lib/auth";

async function handle(request: Request) {
  const auth = await getAuth();
  return auth ? auth.handler(request) : new Response("not set up", { status: 404 });
}

export { handle as GET, handle as POST };
