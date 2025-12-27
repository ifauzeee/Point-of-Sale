import React from 'react';
import styled from 'styled-components';
import { motion } from 'framer-motion';
import { useShift } from '../context/ShiftContext';

const Banner = styled(motion.div)`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 10px 20px;
  font-weight: 600;
  font-size: 0.9rem;
  background: ${props => props.$isOpen
        ? 'linear-gradient(90deg, #10B981, #059669)'
        : 'linear-gradient(90deg, #EF4444, #DC2626)'};
  color: white;
  
  @media (max-width: 1024px) {
    padding: 8px 15px;
    font-size: 0.8rem;
  }
`;

const StatusDot = styled.span`
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: white;
  animation: ${props => props.$isOpen ? 'pulse 2s infinite' : 'none'};
  
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
`;

const TimeText = styled.span`
  font-weight: 400;
  opacity: 0.9;
  margin-left: 8px;
  
  @media (max-width: 768px) {
    display: none;
  }
`;

function StoreStatusBanner() {
    const { activeShift, isLoadingShift } = useShift();

    if (isLoadingShift) {
        return null;
    }

    const isOpen = !!activeShift;

    const formatTime = (dateString) => {
        if (!dateString) return '';
        return new Date(dateString).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <Banner
            $isOpen={isOpen}
            initial={{ y: -50 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.3 }}
        >
            <StatusDot $isOpen={isOpen} />
            {isOpen ? (
                <>
                    🟢 Toko Buka
                    <TimeText>
                        Dibuka sejak {formatTime(activeShift?.start_time)}
                    </TimeText>
                </>
            ) : (
                <>
                    🔴 Toko Tutup
                    <TimeText>
                        Buka kasir untuk mulai berjualan
                    </TimeText>
                </>
            )}
        </Banner>
    );
}

export default StoreStatusBanner;
