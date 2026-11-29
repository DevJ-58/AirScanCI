-- Schéma PostgreSQL (Supabase) généré depuis dev_j_db.py
-- Le seed (dev_j_seed.py) crée ces tables automatiquement.

CREATE TABLE imports (
	id SERIAL NOT NULL, 
	fichier VARCHAR(200) NOT NULL, 
	lignes_total INTEGER NOT NULL, 
	acceptees INTEGER NOT NULL, 
	corrigees INTEGER NOT NULL, 
	rejetees INTEGER NOT NULL, 
	details JSON NOT NULL, 
	auteur VARCHAR(160) NOT NULL, 
	cree_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);

CREATE TABLE parametres (
	cle VARCHAR(60) NOT NULL, 
	valeur VARCHAR(200) NOT NULL, 
	description TEXT, 
	PRIMARY KEY (cle)
);

CREATE TABLE stations (
	id SERIAL NOT NULL, 
	nom VARCHAR(120) NOT NULL, 
	commune VARCHAR(80), 
	latitude FLOAT, 
	longitude FLOAT, 
	active BOOLEAN NOT NULL, 
	creee_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (nom)
);

CREATE TABLE utilisateurs (
	id SERIAL NOT NULL, 
	email VARCHAR(160) NOT NULL, 
	mot_de_passe_hache VARCHAR(200) NOT NULL, 
	role VARCHAR(20) NOT NULL, 
	cree_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (email)
);

CREATE TABLE alertes (
	id SERIAL NOT NULL, 
	station_id INTEGER NOT NULL, 
	type VARCHAR(20) NOT NULL, 
	niveau VARCHAR(20) NOT NULL, 
	message TEXT NOT NULL, 
	horodatage_mesure TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	valeur FLOAT, 
	creee_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	active BOOLEAN NOT NULL, 
	cloturee_le TIMESTAMP WITHOUT TIME ZONE, 
	PRIMARY KEY (id), 
	FOREIGN KEY(station_id) REFERENCES stations (id) ON DELETE CASCADE
);
CREATE INDEX ix_alertes_station_active ON alertes (station_id, active);

CREATE TABLE appareils (
	id SERIAL NOT NULL, 
	identifiant VARCHAR(200) NOT NULL, 
	jeton_push VARCHAR(300), 
	plateforme VARCHAR(20) NOT NULL, 
	station_favorite_id INTEGER, 
	notifications BOOLEAN NOT NULL, 
	seuil_notification VARCHAR(20) NOT NULL, 
	maj_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (identifiant), 
	FOREIGN KEY(station_favorite_id) REFERENCES stations (id) ON DELETE SET NULL
);

CREATE TABLE journal_corrections (
	id SERIAL NOT NULL, 
	station_id INTEGER NOT NULL, 
	horodatage TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	champ VARCHAR(30) NOT NULL, 
	ancienne_valeur FLOAT, 
	nouvelle_valeur FLOAT, 
	motif TEXT NOT NULL, 
	source VARCHAR(20) NOT NULL, 
	cree_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(station_id) REFERENCES stations (id) ON DELETE CASCADE
);

CREATE TABLE mesures (
	id SERIAL NOT NULL, 
	station_id INTEGER NOT NULL, 
	horodatage TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	pm25 FLOAT NOT NULL, 
	pm10 FLOAT NOT NULL, 
	no2 FLOAT NOT NULL, 
	temperature_c FLOAT NOT NULL, 
	vent_kmh FLOAT NOT NULL, 
	indice INTEGER, 
	categorie VARCHAR(20), 
	drapeau_qualite VARCHAR(12) NOT NULL, 
	source VARCHAR(20) NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_mesure_station_horodatage UNIQUE (station_id, horodatage), 
	FOREIGN KEY(station_id) REFERENCES stations (id) ON DELETE CASCADE
);
CREATE INDEX ix_mesures_station_horodatage ON mesures (station_id, horodatage);

CREATE TABLE previsions (
	id SERIAL NOT NULL, 
	station_id INTEGER NOT NULL, 
	horodatage_base TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	horodatage_cible TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	horizon_h INTEGER NOT NULL, 
	pm25_prevu FLOAT, 
	probabilite_pic FLOAT, 
	categorie_prevue VARCHAR(20), 
	version_modele VARCHAR(40) NOT NULL, 
	creee_le TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(station_id) REFERENCES stations (id) ON DELETE CASCADE
);
CREATE INDEX ix_previsions_station_base ON previsions (station_id, horodatage_base);
