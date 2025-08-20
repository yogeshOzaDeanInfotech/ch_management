import { SessionProvider } from "next-auth/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ToastContainer } from "react-toastify";
import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import "react-toastify/dist/ReactToastify.css";
import "../styles/globals.css";

// Create a client with optimized settings
function makeQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {
                // Stale time: how long before data is considered stale
                staleTime: 1000 * 60 * 2, // 2 minutes
                // Cache time: how long to keep data in cache after component unmounts
                cacheTime: 1000 * 60 * 10, // 10 minutes
                // Retry configuration
                retry: (failureCount, error) => {
                    if (error.status === 404) return false;
                    if (error.status === 401) return false;
                    return failureCount < 3;
                },
                retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
                // Refetch configuration
                refetchOnWindowFocus: false,
                refetchOnReconnect: 'always',
                // Keep previous data while fetching
                keepPreviousData: true,
            },
            mutations: {
                // Retry mutations only on network errors
                retry: (failureCount, error) => {
                    if (error.status >= 400 && error.status < 500) return false;
                    return failureCount < 2;
                },
            },
        },
    });
}

export default function App({
    Component,
    pageProps: { session, ...pageProps },
}) {
    const router = useRouter();
    const [queryClient] = useState(() => makeQueryClient());

    // Prefetch on hover
    useEffect(() => {
        const handleRouteChange = (url) => {
            // Log route changes for analytics
            console.log('Route changed to:', url);
        };

        router.events.on('routeChangeComplete', handleRouteChange);
        return () => {
            router.events.off('routeChangeComplete', handleRouteChange);
        };
    }, [router]);

    // Handle online/offline status
    useEffect(() => {
        const handleOnline = () => {
            queryClient.resumePausedMutations();
            queryClient.invalidateQueries();
        };

        const handleOffline = () => {
            console.log('App is offline');
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, [queryClient]);

    return (
        <SessionProvider session={session} refetchInterval={5 * 60}>
            <QueryClientProvider client={queryClient}>
                <Component {...pageProps} />
                <ToastContainer
                    position="top-right"
                    autoClose={3000}
                    hideProgressBar={false}
                    newestOnTop={true}
                    closeOnClick
                    rtl={false}
                    pauseOnFocusLoss
                    draggable
                    pauseOnHover
                    theme="light"
                    limit={3}
                />
                {process.env.NODE_ENV === 'development' && (
                    <ReactQueryDevtools 
                        initialIsOpen={false} 
                        position="bottom-right"
                    />
                )}
            </QueryClientProvider>
        </SessionProvider>
    );
}
