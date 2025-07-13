import React from "react";
import { Pie, Bar, Line } from "react-chartjs-2";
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
