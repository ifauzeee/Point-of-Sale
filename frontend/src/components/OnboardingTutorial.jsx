import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiArrowRight, FiShoppingCart, FiDollarSign, FiPrinter, FiPower } from 'react-icons/fi';

const Overlay = styled(motion.div)`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  z-index: 2000;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
`;

const Card = styled(motion.div)`
  background: var(--bg-surface);
  border-radius: 20px;
  max-width: 500px;
  width: 100%;
  padding: 40px;
  text-align: center;
  position: relative;
`;

const CloseButton = styled.button`
  position: absolute;
  top: 15px;
  right: 15px;
  background: none;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 5px;
  
  &:hover {
    color: var(--text-primary);
  }
`;

const StepIndicator = styled.div`
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 30px;
`;

const Dot = styled.div`
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: ${props => props.$active ? 'var(--primary-color)' : 'var(--border-color)'};
  transition: all 0.3s;
`;

const IconWrapper = styled.div`
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary-color), #8B5CF6);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 24px;
  color: white;
`;

const Title = styled.h2`
  font-size: 1.5rem;
  color: var(--text-primary);
  margin-bottom: 12px;
`;

const Description = styled.p`
  color: var(--text-secondary);
  line-height: 1.6;
  margin-bottom: 30px;
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 12px;
  justify-content: center;
`;

const Button = styled.button`
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
  
  ${props => props.$primary ? `
    background: var(--primary-color);
    color: white;
    border: none;
    
    &:hover {
      opacity: 0.9;
      transform: translateY(-2px);
    }
  ` : `
    background: transparent;
    color: var(--text-secondary);
    border: 1px solid var(--border-color);
    
    &:hover {
      background: var(--bg-main);
    }
  `}
`;

const ONBOARDING_KEY = 'smartpos_onboarding_complete';

const steps = [
    {
        icon: <FiShoppingCart size={36} />,
        title: "Selamat Datang di Smart POS!",
        description: "Aplikasi kasir modern untuk membantu bisnis Anda. Mari kita pelajari cara menggunakannya dalam beberapa langkah sederhana."
    },
    {
        icon: <FiDollarSign size={36} />,
        title: "Buka Kasir untuk Mulai Jualan",
        description: "Saat pertama kali masuk, Anda perlu 'Buka Kasir' terlebih dahulu. Ini seperti membuka toko di pagi hari. Anda bisa memasukkan jumlah uang kas awal yang ada di laci."
    },
    {
        icon: <FiPrinter size={36} />,
        title: "Proses Transaksi dengan Mudah",
        description: "Klik produk untuk menambahkan ke keranjang, lalu klik 'Bayar Sekarang'. Pilih cara bayar (tunai/kartu/QRIS), masukkan nominal, dan cetak struk jika perlu."
    },
    {
        icon: <FiPower size={36} />,
        title: "Tutup Kasir Saat Selesai",
        description: "Di akhir hari, klik 'Tutup Toko' di menu samping. Hitung uang tunai fisik, masukkan jumlahnya, dan sistem akan mencetak laporan harian Anda. Selamat berjualan!"
    }
];

function OnboardingTutorial() {
    const [isOpen, setIsOpen] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);

    useEffect(() => {
        const completed = localStorage.getItem(ONBOARDING_KEY);
        if (!completed) {
            const timer = setTimeout(() => setIsOpen(true), 1000);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleNext = () => {
        if (currentStep < steps.length - 1) {
            setCurrentStep(prev => prev + 1);
        } else {
            handleComplete();
        }
    };

    const handleSkip = () => {
        handleComplete();
    };

    const handleComplete = () => {
        localStorage.setItem(ONBOARDING_KEY, 'true');
        setIsOpen(false);
    };

    const step = steps[currentStep];

    return (
        <AnimatePresence>
            {isOpen && (
                <Overlay
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <Card
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        key={currentStep}
                    >
                        <CloseButton onClick={handleSkip}>
                            <FiX size={24} />
                        </CloseButton>

                        <StepIndicator>
                            {steps.map((_, index) => (
                                <Dot key={index} $active={index === currentStep} />
                            ))}
                        </StepIndicator>

                        <IconWrapper>
                            {step.icon}
                        </IconWrapper>

                        <Title>{step.title}</Title>
                        <Description>{step.description}</Description>

                        <ButtonGroup>
                            {currentStep > 0 && (
                                <Button onClick={() => setCurrentStep(prev => prev - 1)}>
                                    Sebelumnya
                                </Button>
                            )}
                            <Button $primary onClick={handleNext}>
                                {currentStep === steps.length - 1 ? 'Mulai Sekarang!' : 'Lanjut'}
                                <FiArrowRight />
                            </Button>
                        </ButtonGroup>
                    </Card>
                </Overlay>
            )}
        </AnimatePresence>
    );
}

export default OnboardingTutorial;
