import React, { useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { motion } from 'framer-motion';
import { FiLogIn, FiDollarSign } from 'react-icons/fi';
import { startShift } from '../services/api';
import { toast } from 'react-toastify';
import { formatRupiah, parseRupiah } from '../utils/formatters';

const FullPageContainer = styled(motion.div)`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: var(--bg-main);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  padding: 20px;
`;

const ContentCard = styled.div`
  background-color: var(--bg-surface);
  border-radius: 20px;
  width: 100%;
  max-width: 480px;
  padding: 40px;
  text-align: center;
  box-shadow: 0 10px 40px rgba(0,0,0,0.1);
  display: flex;
  flex-direction: column;
  gap: 24px;
`;

const Illustration = styled.div`
  font-size: 4rem;
  color: var(--primary-color);
  margin-bottom: 10px;
`;

const Title = styled.h1`
  font-size: 1.8rem;
  color: var(--text-primary);
  margin: 0;
  font-weight: 700;
`;

const Subtitle = styled.p`
  color: var(--text-secondary);
  font-size: 1rem;
  line-height: 1.5;
  margin: 0;
`;

const InputGroup = styled.div`
  text-align: left;
`;

const Label = styled.label`
  display: block;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-primary);
`;

const Input = styled.input`
  width: 100%;
  padding: 14px;
  border: 1px solid var(--border-color);
  border-radius: 12px;
  font-size: 1.1rem;
  background-color: var(--bg-main);
  color: var(--text-primary);
  transition: all 0.2s;

  &:focus {
    outline: none;
    border-color: var(--primary-color);
    box-shadow: 0 0 0 3px rgba(var(--primary-rgb), 0.1);
  }
`;

const Button = styled.button`
  padding: 16px;
  border-radius: 12px;
  border: none;
  background-color: var(--primary-color);
  color: white;
  font-weight: 600;
  font-size: 1.1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  transition: all 0.2s;

  &:hover:not(:disabled) {
    opacity: 0.9;
    transform: translateY(-2px);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

function StartShiftScreen({ onShiftStarted }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cashOverride, setCashOverride] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const data = {};
      if (cashOverride) {
        const parsed = parseFloat(parseRupiah(cashOverride));
        if (!isNaN(parsed) && parsed >= 0) {
          data.starting_cash_override = parsed;
        }
      }

      await toast.promise(startShift(data), {
        pending: 'Membuka kasir...',
        success: 'Kasir berhasil dibuka! Selamat bekerja.',
        error: (err) => err.message || err.response?.data?.message || 'Gagal membuka kasir.'
      });
      onShiftStarted();
    } catch (error) {
      console.error(error);
      if (error.status === 400 && error.message?.includes('aktif')) {
        toast.info('Anda sudah memiliki shift aktif. Melanjutkan...');
        onShiftStarted();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FullPageContainer
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <ContentCard>
        <Illustration>👋</Illustration>
        <div>
          <Title>Halo, Siap Berjualan?</Title>
          <Subtitle>Mari kita mulai shift hari ini. Sistem akan mencatat kas awal secara otomatis, atau Anda bisa mengubahnya di bawah.</Subtitle>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <InputGroup>
            <Label htmlFor="startingCash">Kas Awal Fisik (Opsional)</Label>
            <Input
              id="startingCash"
              placeholder="Biarkan kosong untuk default"
              value={formatRupiah(cashOverride)}
              onChange={(e) => setCashOverride(e.target.value)}
            />
            <small style={{ color: 'var(--text-secondary)', marginTop: '5px', display: 'block' }}>
              * Jika kosong, akan menggunakan kas awal dari pengaturan toko.
            </small>
          </InputGroup>

          <Button type="submit" disabled={isSubmitting}>
            <FiLogIn size={24} />
            {isSubmitting ? 'Sedang Membuka...' : 'Buka Kasir Sekarang'}
          </Button>
        </form>
      </ContentCard>
    </FullPageContainer>
  );
}

StartShiftScreen.propTypes = {
  onShiftStarted: PropTypes.func.isRequired,
};

export default StartShiftScreen;
