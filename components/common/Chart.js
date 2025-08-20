import React from "react";
import dynamic from "next/dynamic";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
} from "chart.js";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "../ui/card";

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement
);

// Dynamically import charts to avoid including chart.js in the SSR bundle
const Pie = dynamic(() => import("react-chartjs-2").then(m => m.Pie), { ssr: false });
const Bar = dynamic(() => import("react-chartjs-2").then(m => m.Bar), { ssr: false });
const Line = dynamic(() => import("react-chartjs-2").then(m => m.Line), { ssr: false });

const defaultOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: "bottom",
        },
    },
};

export function PieChart({ title, description, data, options = {} }) {
    const chartOptions = {
        ...defaultOptions,
        ...options,
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                {description && (
                    <CardDescription>{description}</CardDescription>
                )}
            </CardHeader>
            <CardContent>
                <div className="h-[300px]">
                    <Pie data={data} options={chartOptions} />
                </div>
            </CardContent>
        </Card>
    );
}

export function BarChart({ title, description, data, options = {} }) {
    const chartOptions = {
        ...defaultOptions,
        ...options,
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                {description && (
                    <CardDescription>{description}</CardDescription>
                )}
            </CardHeader>
            <CardContent>
                <div className="h-[300px]">
                    <Bar data={data} options={chartOptions} />
                </div>
            </CardContent>
        </Card>
    );
}

export function LineChart({ title, description, data, options = {} }) {
    const chartOptions = {
        ...defaultOptions,
        ...options,
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                {description && (
                    <CardDescription>{description}</CardDescription>
                )}
            </CardHeader>
            <CardContent>
                <div className="h-[300px]">
                    <Line data={data} options={chartOptions} />
                </div>
            </CardContent>
        </Card>
    );
}
