export default function DataTable({ columns, data, onRowClick, emptyMessage = 'No data found' }) {
    if (!data || data.length === 0) {
        return (
            <div className="card p-8 text-center">
                <p className="text-gray-400 dark:text-gray-500">{emptyMessage}</p>
            </div>
        );
    }
    return (
        <div className="card overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50">
                            {columns.map((col, i) => (
                                <th key={i} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    {col.header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {data.map((row, i) => (
                            <tr key={row._id || i}
                                onClick={() => onRowClick && onRowClick(row)}
                                className={`hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors ${onRowClick ? 'cursor-pointer' : ''}`}>
                                {columns.map((col, j) => (
                                    <td key={j} className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                                        {col.render ? col.render(row) : row[col.accessor]}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
