import React, { forwardRef } from 'react';
import styled from 'styled-components';

const ReceiptContainer = styled.div`
    width: 80mm;
    padding: 5mm;
    font-family: 'Courier New', Courier, monospace;
    font-size: 12px;
    background-color: white;
    color: black;
    box-sizing: border-box;
    text-align: center;
`;

const Header = styled.div`
    margin-bottom: 2mm;
    border-bottom: 1px dashed black;
    padding-bottom: 2mm;
`;

const Title = styled.h2`
    font-size: 16px;
    margin: 0;
    margin-bottom: 5px;
    font-weight: bold;
`;

const Info = styled.div`
    font-size: 11px;
    margin-bottom: 2px;
`;

const Section = styled.div`
    margin-bottom: 2mm;
    border-bottom: 1px dashed black;
    padding-bottom: 2mm;
`;

const Row = styled.div`
    display: flex;
    justify-content: space-between;
    margin-bottom: 2px;
`;

const Label = styled.div`
    text-align: left;
`;

const Value = styled.div`
    text-align: right;
    font-weight: bold;
`;

const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount || 0);
};

const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}


const ShiftReport = forwardRef(({ reportData, businessName }, ref) => {
    if (!reportData) return null;

    const {
        shiftId,
        startTime,
        endTime,
        userName,
        startingCash,
        totalSales,
        cashSales,
        nonCashSales,
        expectedCash,
        actualCash,
        difference
    } = reportData;

    return (
        <ReceiptContainer ref={ref}>
            <Header>
                <Title>{businessName}</Title>
                <Info>Laporan Tutup Shift</Info>
                <Info>ID: #{shiftId}</Info>
                <Info>Kasir: {userName || '-'}</Info>
            </Header>

            <Section>
                <Row>
                    <Label>Mulai:</Label>
                    <Value>{formatDate(startTime)}</Value>
                </Row>
                <Row>
                    <Label>Selesai:</Label>
                    <Value>{formatDate(endTime)}</Value>
                </Row>
            </Section>

            <Section>
                <Row>
                    <Label>Kas Awal:</Label>
                    <Value>{formatCurrency(startingCash)}</Value>
                </Row>
                <Row>
                    <Label>Total Penjualan:</Label>
                    <Value>{formatCurrency(totalSales)}</Value>
                </Row>
                <Row style={{ fontSize: '10px', color: '#555' }}>
                    <Label>- Tunai:</Label>
                    <Value>{formatCurrency(cashSales)}</Value>
                </Row>
                <Row style={{ fontSize: '10px', color: '#555' }}>
                    <Label>- Non-Tunai:</Label>
                    <Value>{formatCurrency(nonCashSales)}</Value>
                </Row>
                <Row>
                    <Label>Pengeluaran:</Label>
                    <Value>-</Value>
                </Row>
            </Section>

            <Section>
                <Row>
                    <Label>Kas Seharusnya:</Label>
                    <Value>{formatCurrency(expectedCash)}</Value>
                </Row>
                <Row>
                    <Label>Kas Fisik:</Label>
                    <Value>{formatCurrency(actualCash)}</Value>
                </Row>
                <Row>
                    <Label>Selisih:</Label>
                    <Value style={{ color: difference < 0 ? 'black' : 'black' }}>
                        {formatCurrency(difference)}
                    </Value>
                </Row>
            </Section>

            <Info style={{ marginTop: '5mm', fontStyle: 'italic' }}>
                Dicetak pada: {new Date().toLocaleString('id-ID')}
            </Info>
        </ReceiptContainer>
    );
});

export default ShiftReport;
