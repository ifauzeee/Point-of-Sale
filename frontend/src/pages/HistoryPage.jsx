import React, { useState, useEffect, useCallback, useRef } from 'react';
import styled from 'styled-components';
import { getOrders, getOrderById, deleteOrder, exportOrders, clearOrderHistory } from '../services/api';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import { FiEye, FiTrash2, FiDownload, FiAlertTriangle } from 'react-icons/fi';
import OrderDetailModal from '../components/OrderDetailModal';
import Receipt from '../components/Receipt';
import ConfirmationModal from '../components/ConfirmationModal';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { motion, AnimatePresence } from 'framer-motion';
import PageWrapper from '../components/PageWrapper';

import { startOfDay, endOfDay, subDays, startOfMonth, endOfMonth } from 'date-fns';


const QuickFilterButtons = styled.div`
    display: flex;
    gap: 10px;
    margin-left: 20px;
    
    @media (max-width: 768px) {
        margin-left: 0;
        margin-top: 15px;
        width: 100%;
        justify-content: space-between;
    }
`;

const FilterButton = styled.button`
    padding: 10px 15px;
    border-radius: 8px;
    font-weight: 500;
    cursor: pointer;
    background-color: ${props => props.$active ? 'var(--primary-color)' : 'var(--bg-main)'};
    color: ${props => props.$active ? 'white' : 'var(--text-primary)'};
    border: 1px solid ${props => props.$active ? 'var(--primary-color)' : 'var(--border-color)'};
    transition: all 0.2s ease;

    &:hover {
        border-color: var(--primary-color);
        color: var(--primary-color);
    }
`;


const PageContainer = styled.div`
    padding: 30px;
    height: 100%;
    display: flex;
    flex-direction: column;
`;
const PageHeader = styled.header`
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 30px;
    flex-shrink: 0;
`;
const Title = styled.h1`
    font-size: 1.8rem;
`;
const FilterContainer = styled.div`
    display: flex;
    gap: 15px;
    align-items: center;
    margin-bottom: 25px;
    flex-wrap: wrap;
`;
const ExportButton = styled.button`
    background-color: var(--green-color);
    color: white;
    border: none;
    border-radius: 8px;
    padding: 10px 20px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    margin-left: auto;
    &:hover { opacity: 0.9; }
    &:disabled { opacity: 0.5; cursor: not-allowed; }
`;
const TableContainer = styled.div`
    background-color: var(--bg-surface);
    border-radius: 16px;
    border: 1px solid var(--border-color);
    overflow: hidden;
    flex-grow: 1;
    display: flex;
    flex-direction: column;
`;
const TableWrapper = styled.div`
    overflow-x: auto;
    flex-grow: 1;

    &::-webkit-scrollbar {
        display: none;
    }
    scrollbar-width: none;
    -ms-overflow-style: none;
`;
const Table = styled.table`
    width: 100%;
    min-width: 800px;
    border-collapse: collapse;
    white-space: nowrap;
`;
const Th = styled.th`
    text-align: left;
    padding: 15px 20px;
    background-color: var(--bg-main);
    border-bottom: 1px solid var(--border-color);
    font-weight: 600;
    color: var(--text-secondary);
    font-size: 0.9rem;
    text-transform: uppercase;
`;
const Td = styled.td`
    padding: 15px 20px;
    border-bottom: 1px solid var(--border-color);
    color: var(--text-primary);
    vertical-align: middle;
`;
const Tr = styled(motion.tr)`
    &:last-child {
        ${Td} { border-bottom: none; }
    }
`;
const ActionButton = styled.button`
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-secondary);
    margin: 0 5px;
    &:hover {
        color: ${props => props.$danger ? 'var(--red-color)' : 'var(--primary-color)'};
    }
`;
const ClearHistoryButton = styled.button`
    background-color: var(--red-color);
    color: white;
    border: none;
    border-radius: 8px;
    padding: 10px 20px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    margin-left: 15px;
    &:hover { opacity: 0.9; }
    &:disabled { opacity: 0.5; cursor: not-allowed; }
`;
const DatePickerWrapper = styled.div`
    .react-datepicker-wrapper input {
        padding: 10px 15px; border-radius: 8px; border: 1px solid var(--border-color);
        background-color: var(--bg-main); color: var(--text-primary);
        font-weight: 500; width: 130px; cursor: pointer; text-align: center;
    }
`;

const tableRowVariants = {
    hidden: { opacity: 0, y: -10 },
    visible: (i) => ({
        opacity: 1,
        y: 0,
        transition: {
            delay: i * 0.05,
        },
    }),
};

function HistoryPage() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [orderToPrint, setOrderToPrint] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [startDate, setStartDate] = useState(new Date(new Date().setDate(new Date().getDate() - 30)));
    const [endDate, setEndDate] = useState(new Date());

    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [confirmAction, setConfirmAction] = useState({ action: null, id: null });
    const [modalContent, setModalContent] = useState({ title: '', message: '' });
    const [activeFilter, setActiveFilter] = useState('');

    const receiptRef = useRef();
    const handlePrint = useReactToPrint({
        content: () => receiptRef.current,
        documentTitle: `Struk-Pesanan-${orderToPrint?.id || ''}`,
        onAfterPrint: () => setOrderToPrint(null),
    });

    const handlePrintFromModal = async (orderId) => {
        try {
            const res = await getOrderById(orderId);
            setOrderToPrint(res.data);
        } catch (error) {
            toast.error("Gagal menyiapkan data untuk dicetak.");
        }
    };

    useEffect(() => {
        if (orderToPrint) {
            const timer = setTimeout(() => {
                if (receiptRef.current) { handlePrint(); }
                else { toast.error("Gagal mencetak: Komponen struk tidak siap."); }
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [orderToPrint, handlePrint]);

    const handleQuickFilterChange = (filter) => {
        const now = new Date();
        setActiveFilter(filter);
        switch (filter) {
            case 'today':
                setStartDate(startOfDay(now));
                setEndDate(endOfDay(now));
                break;
            case 'last7':
                setStartDate(startOfDay(subDays(now, 6)));
                setEndDate(endOfDay(now));
                break;
            case 'thisMonth':
                setStartDate(startOfMonth(now));
                setEndDate(endOfMonth(now));
                break;
            default:
                setStartDate(new Date(new Date().setDate(new Date().getDate() - 30)));
                setEndDate(new Date());
        }
    };

    const fetchOrders = useCallback(async () => {
        setLoading(true);

        if (activeFilter === '' || activeFilter === null) {

            setActiveFilter('');
        }

        try {
            const res = await getOrders(startDate, endDate);
            setOrders(res.data);
        } catch (error) {
            toast.error(error.response?.data?.message || "Gagal memuat riwayat transaksi.");
            setOrders([]);
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, activeFilter]);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const handleViewDetail = async (orderId) => {
        try {
            const res = await getOrderById(orderId);
            setSelectedOrder(res.data);
            setIsModalOpen(true);
        } catch (error) {
            toast.error("Gagal memuat detail pesanan.");
        }
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedOrder(null);
    };

    const openConfirmation = (action, id = null) => {
        setConfirmAction({ action, id });
        if (action === 'delete') {
            setModalContent({ title: 'Hapus Pesanan', message: `Yakin ingin menghapus pesanan #${id}? Stok akan dikembalikan.` });
        } else if (action === 'clearAll') {
            setModalContent({ title: 'Hapus Semua Riwayat', message: 'Yakin ingin menghapus SELURUH riwayat transaksi? Aksi ini tidak dapat dibatalkan.' });
        }
        setIsConfirmOpen(true);
    };

    const handleConfirm = async () => {
        const { action, id } = confirmAction;
        setIsConfirmOpen(false);
        let promise;

        if (action === 'delete') {
            promise = deleteOrder(id);
        } else if (action === 'clearAll') {
            promise = clearOrderHistory();
        }

        if (promise) {
            await toast.promise(promise, {
                pending: 'Memproses...',
                success: 'Aksi berhasil dijalankan!',
                error: (err) => err.response?.data?.message || 'Gagal menjalankan aksi.'
            });
            fetchOrders();
        }
    };

    const handleExport = async () => {
        toast.info("Mempersiapkan data untuk diunduh...");
        try {
            const response = await exportOrders(startDate, endDate);
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `laporan-transaksi-${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success("Ekspor berhasil!");
        } catch (error) {
            toast.error(error.response?.data?.message || "Gagal mengekspor data.");
        }
    };

    return (
        <>
            <PageWrapper loading={loading}>
                <PageContainer>
                    <PageHeader>
                        <Title>Riwayat Transaksi</Title>
                    </PageHeader>

                    <FilterContainer>
                        <span style={{ fontWeight: 500 }}>Filter Tanggal:</span>
                        <DatePickerWrapper>
                            <DatePicker selected={startDate} onChange={(date) => { setStartDate(date); setActiveFilter(''); }} dateFormat="dd/MM/yyyy" maxDate={endDate} />
                        </DatePickerWrapper>
                        <span>sampai</span>
                        <DatePickerWrapper>
                            <DatePicker selected={endDate} onChange={(date) => { setEndDate(date); setActiveFilter(''); }} dateFormat="dd/MM/yyyy" minDate={startDate} />
                        </DatePickerWrapper>
                        <QuickFilterButtons>
                            <FilterButton onClick={() => handleQuickFilterChange('today')} $active={activeFilter === 'today'}>Hari Ini</FilterButton>
                            <FilterButton onClick={() => handleQuickFilterChange('last7')} $active={activeFilter === 'last7'}>7 Hari</FilterButton>
                            <FilterButton onClick={() => handleQuickFilterChange('thisMonth')} $active={activeFilter === 'thisMonth'}>Bulan Ini</FilterButton>
                        </QuickFilterButtons>
                        <ExportButton onClick={handleExport}><FiDownload size={16} /> Ekspor CSV</ExportButton>
                        <ClearHistoryButton onClick={() => openConfirmation('clearAll')}><FiAlertTriangle size={16} /> Hapus Riwayat</ClearHistoryButton>
                    </FilterContainer>

                    <TableContainer>
                        <TableWrapper>
                            <Table>
                                <thead>
                                    <tr>
                                        <Th style={{ width: '10%' }}>ID Pesanan</Th>
                                        <Th style={{ width: '25%' }}>Tanggal</Th>
                                        <Th style={{ width: '15%' }}>Kasir</Th>
                                        <Th style={{ width: '15%' }}>Pelanggan</Th>
                                        <Th style={{ width: '10%', textAlign: 'center' }}>Metode</Th>
                                        <Th style={{ width: '15%', textAlign: 'right' }}>Total</Th>
                                        <Th style={{ width: '10%', textAlign: 'center' }}>Aksi</Th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <AnimatePresence>
                                        {orders.length > 0 ? (
                                            orders.map((order, i) => (
                                                <Tr key={order.id} custom={i} initial="hidden" animate="visible" variants={tableRowVariants}>
                                                    <Td>#{order.id}</Td>
                                                    <Td>{new Date(order.created_at).toLocaleString('id-ID')}</Td>
                                                    <Td>{order.cashier_name}</Td>
                                                    <Td>{order.customer_name || '-'}</Td>
                                                    <Td style={{ textAlign: 'center' }}>{order.payment_method}</Td>
                                                    <Td style={{ textAlign: 'right', fontWeight: 600 }}>Rp {new Intl.NumberFormat('id-ID').format(order.total_amount)}</Td>
                                                    <Td style={{ textAlign: 'center' }}>
                                                        <ActionButton onClick={() => handleViewDetail(order.id)}>
                                                            <FiEye size={18} />
                                                        </ActionButton>
                                                        <ActionButton $danger onClick={() => openConfirmation('delete', order.id)}>
                                                            <FiTrash2 size={18} />
                                                        </ActionButton>
                                                    </Td>
                                                </Tr>
                                            ))
                                        ) : (
                                            <Tr>
                                                <Td colSpan="7" style={{ textAlign: 'center', padding: '50px 0' }}>
                                                    Tidak ada riwayat transaksi pada rentang tanggal ini.
                                                </Td>
                                            </Tr>
                                        )}
                                    </AnimatePresence>
                                </tbody>
                            </Table>
                        </TableWrapper>
                    </TableContainer>
                </PageContainer>
            </PageWrapper>

            {isModalOpen && selectedOrder && (
                <OrderDetailModal
                    isOpen={isModalOpen}
                    onClose={handleCloseModal}
                    order={selectedOrder}
                    onPrint={handlePrintFromModal}
                />
            )}

            <ConfirmationModal
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={handleConfirm}
                title={modalContent.title}
                message={modalContent.message}
            />

            <div style={{ display: 'none' }}>
                <Receipt ref={receiptRef} order={orderToPrint} />
            </div>
        </>
    );
}

export default HistoryPage;