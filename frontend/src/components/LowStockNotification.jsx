import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { motion, AnimatePresence } from 'framer-motion';
import { FiAlertTriangle, FiX, FiPackage } from 'react-icons/fi';
import { getStockInfo } from '../services/api';

const NotificationContainer = styled(motion.div)`
  position: fixed;
  top: 80px;
  right: 20px;
  z-index: 998;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 350px;
  
  @media (max-width: 768px) {
    top: auto;
    bottom: 100px;
    right: 10px;
    left: 10px;
    max-width: none;
  }
`;

const Alert = styled(motion.div)`
  background: linear-gradient(135deg, #FEF3C7, #FDE68A);
  border: 1px solid #F59E0B;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  box-shadow: 0 4px 15px rgba(245, 158, 11, 0.3);
`;

const IconWrapper = styled.div`
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #F59E0B;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const Content = styled.div`
  flex: 1;
`;

const Title = styled.div`
  font-weight: 600;
  color: #92400E;
  margin-bottom: 4px;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const Message = styled.div`
  font-size: 0.85rem;
  color: #A3622B;
  line-height: 1.4;
`;

const ProductList = styled.div`
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #D97706;
`;

const ProductItem = styled.div`
  font-size: 0.8rem;
  color: #92400E;
  padding: 4px 0;
  display: flex;
  justify-content: space-between;
`;

const CloseButton = styled.button`
  background: none;
  border: none;
  color: #92400E;
  cursor: pointer;
  padding: 0;
  opacity: 0.7;
  
  &:hover {
    opacity: 1;
  }
`;

const NOTIFICATION_DISMISSED_KEY = 'lowstock_dismissed_';
const LOW_STOCK_THRESHOLD = 10;

function LowStockNotification() {
    const [lowStockProducts, setLowStockProducts] = useState([]);
    const [isDismissed, setIsDismissed] = useState(false);

    useEffect(() => {
        const checkStock = async () => {
            try {
                const res = await getStockInfo();
                if (res.data && res.data.lowStockProducts) {
                    const lowStock = res.data.lowStockProducts.filter(p => p.stock <= LOW_STOCK_THRESHOLD && p.stock > 0);
                    setLowStockProducts(lowStock.slice(0, 5));

                    const today = new Date().toISOString().slice(0, 10);
                    const dismissed = localStorage.getItem(NOTIFICATION_DISMISSED_KEY + today);
                    setIsDismissed(!!dismissed);
                }
            } catch (error) {
                console.error('Failed to check stock info:', error);
            }
        };

        checkStock();
        const interval = setInterval(checkStock, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    const handleDismiss = () => {
        const today = new Date().toISOString().slice(0, 10);
        localStorage.setItem(NOTIFICATION_DISMISSED_KEY + today, 'true');
        setIsDismissed(true);
    };

    if (isDismissed || lowStockProducts.length === 0) {
        return null;
    }

    return (
        <NotificationContainer>
            <AnimatePresence>
                <Alert
                    initial={{ x: 100, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: 100, opacity: 0 }}
                    transition={{ type: 'spring', damping: 20 }}
                >
                    <IconWrapper>
                        <FiAlertTriangle size={20} />
                    </IconWrapper>
                    <Content>
                        <Title>
                            <FiPackage size={16} />
                            Stok Hampir Habis!
                        </Title>
                        <Message>
                            {lowStockProducts.length} produk memiliki stok di bawah {LOW_STOCK_THRESHOLD} unit.
                        </Message>
                        <ProductList>
                            {lowStockProducts.map((product, index) => (
                                <ProductItem key={index}>
                                    <span>{product.name}</span>
                                    <strong>{product.stock} tersisa</strong>
                                </ProductItem>
                            ))}
                        </ProductList>
                    </Content>
                    <CloseButton onClick={handleDismiss}>
                        <FiX size={18} />
                    </CloseButton>
                </Alert>
            </AnimatePresence>
        </NotificationContainer>
    );
}

export default LowStockNotification;
