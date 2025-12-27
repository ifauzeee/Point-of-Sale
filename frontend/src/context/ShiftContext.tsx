import React, { createContext, useState, useCallback, useEffect, useContext, ReactNode } from 'react';
import { getCurrentShift } from '../services/api';

export interface Shift {
    id: number;
    start_time: string;
    end_time: string | null;
    cashier_id: number;
    initial_cash: number;
    final_cash?: number;
    total_sales_cash?: number;
    difference?: number;
    status?: string;
    [key: string]: any;
}

interface ShiftContextType {
    activeShift: Shift | null;
    setActiveShift: React.Dispatch<React.SetStateAction<Shift | null>>;
    isLoadingShift: boolean;
    refreshShiftStatus: () => Promise<void>;
}

export const ShiftContext = createContext<ShiftContextType | undefined>(undefined);

export const useShift = () => {
    const context = useContext(ShiftContext);
    if (!context) {
        throw new Error("useShift must be used within a ShiftProvider");
    }
    return context;
};

export const ShiftProvider = ({ children }: { children: ReactNode }) => {
    const [activeShift, setActiveShift] = useState<Shift | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const checkActiveShift = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            setIsLoading(false);
            setActiveShift(null);
            return;
        }

        try {
            setIsLoading(true);
            const res = await getCurrentShift();
            if (res.data.active) {
                setActiveShift(res.data.shift);
            } else {
                setActiveShift(null);
            }
        } catch (error) {
            console.error("Failed to check active shift:", error);
            setActiveShift(null);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        checkActiveShift();
    }, [checkActiveShift]);

    const value: ShiftContextType = {
        activeShift,
        setActiveShift,
        isLoadingShift: isLoading,
        refreshShiftStatus: checkActiveShift
    };

    return (
        <ShiftContext.Provider value={value}>
            {children}
        </ShiftContext.Provider>
    );
};