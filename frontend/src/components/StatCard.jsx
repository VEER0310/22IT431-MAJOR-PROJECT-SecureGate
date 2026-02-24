export default function StatCard({ title, value, icon, trend, color = 'blue' }) {
    const colors = {
        blue: 'from-blue-500 to-indigo-600',
        green: 'from-emerald-500 to-green-600',
        red: 'from-red-500 to-rose-600',
        orange: 'from-orange-500 to-amber-600',
        purple: 'from-purple-500 to-violet-600',
        pink: 'from-pink-500 to-rose-500',
    };
    return (
        <div className="stat-card flex items-start justify-between">
            <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">{title}</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
                {trend !== undefined && (
                    <p className={`text-sm mt-2 font-medium ${trend >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
                    </p>
                )}
            </div>
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors[color]} flex items-center justify-center text-2xl shadow-lg`}>
                {icon}
            </div>
        </div>
    );
}
