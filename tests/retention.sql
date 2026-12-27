DELETE FROM archive WHERE path='/expiry';
DELETE FROM votes WHERE path='/expiry';
INSERT INTO votes VALUES
('1','/expiry','old',0,'expire',datetime('now','-90 days')),
('1','/expiry','recent',1,'retain',datetime('now','-89 days'));
