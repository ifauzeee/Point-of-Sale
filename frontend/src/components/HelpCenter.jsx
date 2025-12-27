import React, { useState } from 'react';
import styled from 'styled-components';
import { motion, AnimatePresence } from 'framer-motion';
import { FiHelpCircle, FiChevronDown, FiX, FiShoppingCart, FiDollarSign, FiUsers, FiPackage } from 'react-icons/fi';

const FloatingButton = styled(motion.button)`
  position: fixed;
  bottom: 100px;
  right: 20px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary-color), #8B5CF6);
  color: white;
  border: none;
  cursor: pointer;
  box-shadow: 0 4px 20px rgba(0,0,0,0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  
  @media (max-width: 1024px) {
    bottom: 80px;
  }
  
  &:hover {
    transform: scale(1.1);
  }
`;

const ModalBackdrop = styled(motion.div)`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 1500;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
`;

const ModalContainer = styled(motion.div)`
  background: var(--bg-surface);
  border-radius: 16px;
  max-width: 600px;
  width: 100%;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
`;

const ModalHeader = styled.div`
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const ModalTitle = styled.h2`
  margin: 0;
  font-size: 1.3rem;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 10px;
`;

const CloseButton = styled.button`
  background: none;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 5px;
  
  &:hover {
    color: var(--text-primary);
  }
`;

const ModalBody = styled.div`
  padding: 20px 24px;
  overflow-y: auto;
  flex: 1;
`;

const FAQItem = styled.div`
  border-bottom: 1px solid var(--border-color);
  
  &:last-child {
    border-bottom: none;
  }
`;

const FAQQuestion = styled.button`
  width: 100%;
  padding: 16px 0;
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--text-primary);
  font-weight: 500;
  font-size: 1rem;
  
  svg {
    transition: transform 0.3s;
    transform: ${props => props.$open ? 'rotate(180deg)' : 'rotate(0)'};
    color: var(--text-secondary);
  }
  
  &:hover {
    color: var(--primary-color);
  }
`;

const FAQAnswer = styled(motion.div)`
  color: var(--text-secondary);
  line-height: 1.6;
  padding-bottom: 16px;
  font-size: 0.95rem;
`;

const CategoryHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 0 8px;
  color: var(--primary-color);
  font-weight: 600;
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  
  &:first-child {
    padding-top: 0;
  }
`;

const faqData = [
    {
        category: "Memulai",
        icon: <FiShoppingCart size={16} />,
        items: [
            {
                question: "Bagaimana cara memulai berjualan?",
                answer: "Setelah login, klik tombol 'Buka Kasir Sekarang' di halaman Menu Kasir. Masukkan kas awal (opsional), lalu klik untuk memulai. Setelah kasir terbuka, Anda bisa mulai menambahkan produk ke keranjang."
            },
            {
                question: "Apa itu 'Kas Awal'?",
                answer: "Kas awal adalah jumlah uang tunai yang ada di laci kasir saat Anda memulai shift. Ini penting untuk menghitung selisih kas di akhir hari. Jika dikosongkan, sistem akan menggunakan nilai default dari pengaturan."
            }
        ]
    },
    {
        category: "Transaksi",
        icon: <FiDollarSign size={16} />,
        items: [
            {
                question: "Bagaimana cara menambah produk ke keranjang?",
                answer: "Klik kartu produk di sebelah kiri layar. Produk akan otomatis masuk ke keranjang di sebelah kanan. Jika produk memiliki beberapa varian (ukuran/rasa), pilih varian yang diinginkan."
            },
            {
                question: "Bagaimana cara memproses pembayaran?",
                answer: "Setelah keranjang terisi, klik 'Bayar Sekarang'. Pilih cara bayar (Tunai, Kartu, atau QRIS). Jika tunai, masukkan nominal uang yang diterima. Klik 'Selesaikan Transaksi' untuk memproses."
            },
            {
                question: "Bagaimana cara mencetak struk?",
                answer: "Setelah transaksi berhasil, akan muncul popup. Klik 'Cetak Struk' untuk mencetak. Pastikan printer sudah terhubung dan dinyalakan."
            }
        ]
    },
    {
        category: "Produk & Stok",
        icon: <FiPackage size={16} />,
        items: [
            {
                question: "Kenapa produk tidak bisa diklik?",
                answer: "Produk akan berwarna abu-abu dan tidak bisa diklik jika stoknya habis (0). Tambahkan stok melalui menu 'Daftar Produk' untuk mengaktifkannya kembali."
            },
            {
                question: "Bagaimana cara menambah stok produk?",
                answer: "Buka menu 'Daftar Produk' (untuk Admin), pilih produk, lalu edit untuk mengubah jumlah stok. Anda juga bisa menggunakan fitur 'Terima Stok' untuk penambahan massal."
            }
        ]
    },
    {
        category: "Tutup Kasir",
        icon: <FiUsers size={16} />,
        items: [
            {
                question: "Bagaimana cara menutup kasir?",
                answer: "Klik tombol 'Tutup Toko' di menu samping (sidebar). Hitung uang tunai fisik di laci, masukkan jumlahnya, lalu klik 'Tutup Kasir & Cetak'. Laporan akan dicetak dan Anda akan logout otomatis."
            },
            {
                question: "Apa itu 'Selisih Kas'?",
                answer: "Selisih adalah perbedaan antara uang yang seharusnya ada di laci (dari sistem) dengan uang fisik yang Anda hitung. Selisih positif berarti ada kelebihan, negatif berarti ada kekurangan."
            }
        ]
    }
];

function HelpCenter() {
    const [isOpen, setIsOpen] = useState(false);
    const [openQuestions, setOpenQuestions] = useState({});

    const toggleQuestion = (categoryIndex, itemIndex) => {
        const key = `${categoryIndex}-${itemIndex}`;
        setOpenQuestions(prev => ({
            ...prev,
            [key]: !prev[key]
        }));
    };

    return (
        <>
            <FloatingButton
                onClick={() => setIsOpen(true)}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                title="Bantuan"
            >
                <FiHelpCircle size={28} />
            </FloatingButton>

            <AnimatePresence>
                {isOpen && (
                    <ModalBackdrop
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsOpen(false)}
                    >
                        <ModalContainer
                            initial={{ y: 50, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 50, opacity: 0 }}
                            onClick={e => e.stopPropagation()}
                        >
                            <ModalHeader>
                                <ModalTitle>
                                    <FiHelpCircle /> Pusat Bantuan
                                </ModalTitle>
                                <CloseButton onClick={() => setIsOpen(false)}>
                                    <FiX size={24} />
                                </CloseButton>
                            </ModalHeader>

                            <ModalBody>
                                {faqData.map((category, catIndex) => (
                                    <div key={catIndex}>
                                        <CategoryHeader>
                                            {category.icon} {category.category}
                                        </CategoryHeader>
                                        {category.items.map((item, itemIndex) => {
                                            const key = `${catIndex}-${itemIndex}`;
                                            const isQuestionOpen = openQuestions[key];
                                            return (
                                                <FAQItem key={itemIndex}>
                                                    <FAQQuestion
                                                        onClick={() => toggleQuestion(catIndex, itemIndex)}
                                                        $open={isQuestionOpen}
                                                    >
                                                        {item.question}
                                                        <FiChevronDown size={20} />
                                                    </FAQQuestion>
                                                    <AnimatePresence>
                                                        {isQuestionOpen && (
                                                            <FAQAnswer
                                                                initial={{ height: 0, opacity: 0 }}
                                                                animate={{ height: 'auto', opacity: 1 }}
                                                                exit={{ height: 0, opacity: 0 }}
                                                                transition={{ duration: 0.2 }}
                                                            >
                                                                {item.answer}
                                                            </FAQAnswer>
                                                        )}
                                                    </AnimatePresence>
                                                </FAQItem>
                                            );
                                        })}
                                    </div>
                                ))}
                            </ModalBody>
                        </ModalContainer>
                    </ModalBackdrop>
                )}
            </AnimatePresence>
        </>
    );
}

export default HelpCenter;
