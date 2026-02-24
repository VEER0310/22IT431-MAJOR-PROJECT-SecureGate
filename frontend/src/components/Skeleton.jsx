export function SkeletonCard() {
    return (
        <div className="card p-6 space-y-4">
            <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded skeleton w-1/3" />
            <div className="h-8 bg-gray-200 dark:bg-gray-800 rounded skeleton w-1/2" />
            <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded skeleton w-2/3" />
        </div>
    );
}

export function SkeletonTable({ rows = 5 }) {
    return (
        <div className="card overflow-hidden">
            <div className="p-4 space-y-3">
                <div className="h-8 bg-gray-200 dark:bg-gray-800 rounded skeleton" />
                {Array.from({ length: rows }).map((_, i) => (
                    <div key={i} className="h-12 bg-gray-100 dark:bg-gray-800/50 rounded skeleton" />
                ))}
            </div>
        </div>
    );
}

export function SkeletonLine({ width = 'w-full', height = 'h-4' }) {
    return <div className={`${width} ${height} bg-gray-200 dark:bg-gray-800 rounded skeleton`} />;
}
