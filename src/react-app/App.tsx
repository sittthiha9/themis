import { useCallback, useEffect, useState } from "react";
import { HomePage } from "./pages/HomePage";
import { RoomPage } from "./pages/RoomPage";

function parseRoomId(pathname: string): string | null {
	const match = pathname.match(/^\/room\/([^/]+)\/?$/);
	return match?.[1] ? decodeURIComponent(match[1]) : null;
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
		return <RoomPage roomId={roomId} />;
	}

	return <HomePage onOpenRoom={(id) => navigate(`/room/${id}`)} />;
}
