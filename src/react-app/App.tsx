import { LoaderCircle } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { AppShell } from "./components/AppShell";
import { HomePage } from "./pages/HomePage";

const RoomPage = lazy(() =>
	import("./pages/RoomPage").then((mod) => ({ default: mod.RoomPage })),
);

function parseRoomId(pathname: string): string | null {
	const match = pathname.match(/^\/room\/([^/]+)\/?$/);
	if (!match?.[1]) return null;
	try {
		return decodeURIComponent(match[1]);
	} catch {
		return null;
	}
}

export default function App() {
	const [path, setPath] = useState(() => window.location.pathname);

	useEffect(() => {
		const onPop = () => setPath(window.location.pathname);
		window.addEventListener("popstate", onPop);
		return () => window.removeEventListener("popstate", onPop);
	}, []);

	const navigate = useCallback((next: string) => {
		if (window.location.pathname === next) {
			setPath(next);
			return;
		}
		window.history.pushState({}, "", next);
		setPath(next);
	}, []);

	const roomId = parseRoomId(path);

	if (roomId) {
		return (
			<Suspense
				fallback={
					<AppShell className="justify-center py-8">
						<div
							role="status"
							className="flex items-center gap-3 border-y border-control bg-card p-4 font-display text-lg font-medium text-ink"
						>
							<LoaderCircle className="size-5 animate-spin text-accent" aria-hidden />
							Opening room…
						</div>
					</AppShell>
				}
			>
				<RoomPage roomId={roomId} />
			</Suspense>
		);
	}

	return <HomePage onOpenRoom={(id) => navigate(`/room/${id}`)} />;
}
