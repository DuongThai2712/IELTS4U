
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `ai_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_jobs` (
  `id` varchar(64) NOT NULL,
  `type` varchar(20) NOT NULL,
  `attempt_id` varchar(26) DEFAULT NULL,
  `ref_id` varchar(64) DEFAULT NULL,
  `status` varchar(8) NOT NULL DEFAULT 'QUEUED',
  `tries` smallint(5) unsigned NOT NULL DEFAULT 0,
  `model_version` varchar(64) DEFAULT NULL,
  `output` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`output`)),
  `error` text DEFAULT NULL,
  `usage` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`usage`)),
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `finished_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ai_jobs_status_created_at_index` (`status`,`created_at`),
  KEY `ai_jobs_attempt_id_index` (`attempt_id`),
  CONSTRAINT `ai_jobs_attempt_id_foreign` FOREIGN KEY (`attempt_id`) REFERENCES `attempts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `ai_jobs` WRITE;
/*!40000 ALTER TABLE `ai_jobs` DISABLE KEYS */;
INSERT INTO `ai_jobs` VALUES
('58f53572868351e0143a0a64e0','AI_GRADE_WRITING','97883f8c5dae8837b815e15f31','DEV_EXAM_1_W1','DONE',1,'claude-haiku-5-5','{\"band\":6,\"criteria\":{\"task\":{\"band\":6,\"comment\":\"\\u0110\\u1ea1t y\\u00eau c\\u1ea7u ch\\u00ednh.\"},\"coherence\":{\"band\":6.5,\"comment\":\"Li\\u00ean k\\u1ebft \\u00fd kh\\u00e1 r\\u00f5.\"},\"lexical\":{\"band\":6.5,\"comment\":\"T\\u1eeb v\\u1ef1ng h\\u1ecdc thu\\u1eadt \\u0111\\u1ee7 d\\u00f9ng.\"},\"grammar\":{\"band\":6,\"comment\":\"C\\u00f2n v\\u00e0i l\\u1ed7i th\\u00ec v\\u00e0 s\\u1ed1 nhi\\u1ec1u.\"}},\"word_count\":168,\"strengths\":[\"M\\u1edf b\\u00e0i n\\u00eau r\\u00f5 xu h\\u01b0\\u1edbng ch\\u00ednh\",\"C\\u00f3 so s\\u00e1nh s\\u1ed1 li\\u1ec7u theo th\\u1eddi gian\"],\"improvements\":[\"Th\\u00eam v\\u00ed d\\u1ee5 c\\u1ee5 th\\u1ec3 cho lu\\u1eadn \\u0111i\\u1ec3m\"],\"suggestions\":[\"D\\u00f9ng \\\"however\\\" \\u0111\\u1ec3 n\\u1ed1i \\u00fd \\u0111\\u1ed1i l\\u1eadp r\\u00f5 h\\u01a1n\",\"Ki\\u1ec3m tra l\\u1ea1i th\\u00ec c\\u1ee7a \\u0111\\u1ed9ng t\\u1eeb trong c\\u00e2u ph\\u1ee9c\"]}',NULL,'{\"input_tokens\":1450,\"output_tokens\":420}','2026-12-18 09:05:02.394','2026-12-18 09:05:20.394'),
('7801d1bd767046e87fea9d0475','AI_GRADE_SPEAKING','8ece5274f0d1a627151fe5358c',NULL,'DONE',1,'claude-haiku-5-5','{\"band\":6,\"criteria\":{\"fluency\":{\"band\":6,\"comment\":\"\\u0110\\u1ea1t m\\u1ee9c kh\\u00e1, c\\u1ea7n luy\\u1ec7n th\\u00eam \\u0111\\u1ed9 d\\u00e0i c\\u00e2u tr\\u1ea3 l\\u1eddi.\"},\"lexical\":{\"band\":6.5,\"comment\":\"T\\u1eeb v\\u1ef1ng \\u0111\\u1ee7 cho ch\\u1ee7 \\u0111\\u1ec1 quen.\"},\"grammar\":{\"band\":6,\"comment\":\"\\u0110\\u1ea1t m\\u1ee9c kh\\u00e1, c\\u1ea7n luy\\u1ec7n th\\u00eam \\u0111\\u1ed9 d\\u00e0i c\\u00e2u tr\\u1ea3 l\\u1eddi.\"},\"pronunciation\":{\"band\":5.5,\"comment\":\"\\u01af\\u1edbc l\\u01b0\\u1ee3ng t\\u1eeb \\u0111\\u1ed9 tin c\\u1eady nh\\u1eadn d\\u1ea1ng gi\\u1ecdng n\\u00f3i.\"}},\"per_part\":[{\"part\":1,\"band\":6.5,\"comment\":\"Tr\\u1ea3 l\\u1eddi t\\u1ef1 nhi\\u00ean, \\u0111\\u1ee7 \\u00fd.\"},{\"part\":2,\"band\":5.5,\"comment\":\"Long turn c\\u00f2n ng\\u1eafn, thi\\u1ebfu chi ti\\u1ebft.\"},{\"part\":3,\"band\":6,\"comment\":\"Th\\u1ea3o lu\\u1eadn \\u1ed5n nh\\u01b0ng \\u00edt v\\u00ed d\\u1ee5.\"}],\"comment\":\"Ph\\u00e1t \\u00e2m \\u0111\\u01b0\\u1ee3c \\u01b0\\u1edbc l\\u01b0\\u1ee3ng t\\u1eeb transcript; Part 2 c\\u1ea7n n\\u00f3i \\u0111\\u1ee7 2 ph\\u00fat.\",\"strengths\":[\"Part 1 tr\\u00f4i ch\\u1ea3y\"],\"improvements\":[\"Part 2 c\\u1ea7n c\\u1ea5u tr\\u00fac \\u00fd r\\u00f5 h\\u01a1n\"],\"suggestions\":[\"Luy\\u1ec7n n\\u00f3i \\u0111\\u1ee7 th\\u1eddi l\\u01b0\\u1ee3ng tr\\u01b0\\u1edbc khi v\\u00e0o thi\"]}',NULL,'{\"input_tokens\":980,\"output_tokens\":260}','2026-12-18 09:05:02.394','2026-12-18 09:05:26.394'),
('b186ae38477e9e0d2961b3a17b','AI_GRADE_WRITING','97883f8c5dae8837b815e15f31','DEV_EXAM_1_W2','DONE',1,'claude-haiku-5-5','{\"band\":6.5,\"criteria\":{\"task\":{\"band\":6.5,\"comment\":\"\\u0110\\u1ea1t y\\u00eau c\\u1ea7u ch\\u00ednh.\"},\"coherence\":{\"band\":6.5,\"comment\":\"Li\\u00ean k\\u1ebft \\u00fd kh\\u00e1 r\\u00f5.\"},\"lexical\":{\"band\":6.5,\"comment\":\"T\\u1eeb v\\u1ef1ng h\\u1ecdc thu\\u1eadt \\u0111\\u1ee7 d\\u00f9ng.\"},\"grammar\":{\"band\":6,\"comment\":\"C\\u00f2n v\\u00e0i l\\u1ed7i th\\u00ec v\\u00e0 s\\u1ed1 nhi\\u1ec1u.\"}},\"word_count\":262,\"strengths\":[\"M\\u1edf b\\u00e0i n\\u00eau r\\u00f5 xu h\\u01b0\\u1edbng ch\\u00ednh\",\"C\\u00f3 so s\\u00e1nh s\\u1ed1 li\\u1ec7u theo th\\u1eddi gian\"],\"improvements\":[\"Th\\u00eam v\\u00ed d\\u1ee5 c\\u1ee5 th\\u1ec3 cho lu\\u1eadn \\u0111i\\u1ec3m\"],\"suggestions\":[\"D\\u00f9ng \\\"however\\\" \\u0111\\u1ec3 n\\u1ed1i \\u00fd \\u0111\\u1ed1i l\\u1eadp r\\u00f5 h\\u01a1n\",\"Ki\\u1ec3m tra l\\u1ea1i th\\u00ec c\\u1ee7a \\u0111\\u1ed9ng t\\u1eeb trong c\\u00e2u ph\\u1ee9c\"]}',NULL,'{\"input_tokens\":1450,\"output_tokens\":420}','2026-12-18 09:05:02.394','2026-12-18 09:05:20.394'),
('b90fddd64f65af6035407a7858','AI_GRADE_WRITING','8ece5274f0d1a627151fe5358c','DEV_EXAM_1_W1','DONE',1,'claude-haiku-5-5','{\"band\":6,\"criteria\":{\"task\":{\"band\":6,\"comment\":\"\\u0110\\u1ea1t y\\u00eau c\\u1ea7u ch\\u00ednh.\"},\"coherence\":{\"band\":6.5,\"comment\":\"Li\\u00ean k\\u1ebft \\u00fd kh\\u00e1 r\\u00f5.\"},\"lexical\":{\"band\":6.5,\"comment\":\"T\\u1eeb v\\u1ef1ng h\\u1ecdc thu\\u1eadt \\u0111\\u1ee7 d\\u00f9ng.\"},\"grammar\":{\"band\":6,\"comment\":\"C\\u00f2n v\\u00e0i l\\u1ed7i th\\u00ec v\\u00e0 s\\u1ed1 nhi\\u1ec1u.\"}},\"word_count\":168,\"strengths\":[\"M\\u1edf b\\u00e0i n\\u00eau r\\u00f5 xu h\\u01b0\\u1edbng ch\\u00ednh\",\"C\\u00f3 so s\\u00e1nh s\\u1ed1 li\\u1ec7u theo th\\u1eddi gian\"],\"improvements\":[\"Th\\u00eam v\\u00ed d\\u1ee5 c\\u1ee5 th\\u1ec3 cho lu\\u1eadn \\u0111i\\u1ec3m\"],\"suggestions\":[\"D\\u00f9ng \\\"however\\\" \\u0111\\u1ec3 n\\u1ed1i \\u00fd \\u0111\\u1ed1i l\\u1eadp r\\u00f5 h\\u01a1n\",\"Ki\\u1ec3m tra l\\u1ea1i th\\u00ec c\\u1ee7a \\u0111\\u1ed9ng t\\u1eeb trong c\\u00e2u ph\\u1ee9c\"]}',NULL,'{\"input_tokens\":1450,\"output_tokens\":420}','2026-12-18 09:05:02.394','2026-12-18 09:05:20.394'),
('efa5f25714b4a47bb81ee1da73','AI_GRADE_WRITING','8ece5274f0d1a627151fe5358c','DEV_EXAM_1_W2','DONE',1,'claude-haiku-5-5','{\"band\":6.5,\"criteria\":{\"task\":{\"band\":6.5,\"comment\":\"\\u0110\\u1ea1t y\\u00eau c\\u1ea7u ch\\u00ednh.\"},\"coherence\":{\"band\":6.5,\"comment\":\"Li\\u00ean k\\u1ebft \\u00fd kh\\u00e1 r\\u00f5.\"},\"lexical\":{\"band\":6.5,\"comment\":\"T\\u1eeb v\\u1ef1ng h\\u1ecdc thu\\u1eadt \\u0111\\u1ee7 d\\u00f9ng.\"},\"grammar\":{\"band\":6,\"comment\":\"C\\u00f2n v\\u00e0i l\\u1ed7i th\\u00ec v\\u00e0 s\\u1ed1 nhi\\u1ec1u.\"}},\"word_count\":262,\"strengths\":[\"M\\u1edf b\\u00e0i n\\u00eau r\\u00f5 xu h\\u01b0\\u1edbng ch\\u00ednh\",\"C\\u00f3 so s\\u00e1nh s\\u1ed1 li\\u1ec7u theo th\\u1eddi gian\"],\"improvements\":[\"Th\\u00eam v\\u00ed d\\u1ee5 c\\u1ee5 th\\u1ec3 cho lu\\u1eadn \\u0111i\\u1ec3m\"],\"suggestions\":[\"D\\u00f9ng \\\"however\\\" \\u0111\\u1ec3 n\\u1ed1i \\u00fd \\u0111\\u1ed1i l\\u1eadp r\\u00f5 h\\u01a1n\",\"Ki\\u1ec3m tra l\\u1ea1i th\\u00ec c\\u1ee7a \\u0111\\u1ed9ng t\\u1eeb trong c\\u00e2u ph\\u1ee9c\"]}',NULL,'{\"input_tokens\":1450,\"output_tokens\":420}','2026-12-18 09:05:02.394','2026-12-18 09:05:20.394');
/*!40000 ALTER TABLE `ai_jobs` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `attempt_answers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `attempt_answers` (
  `attempt_id` varchar(26) NOT NULL,
  `question_id` varchar(64) NOT NULL,
  `value` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`value`)),
  `correct` tinyint(1) DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`attempt_id`,`question_id`),
  CONSTRAINT `attempt_answers_attempt_id_foreign` FOREIGN KEY (`attempt_id`) REFERENCES `attempts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `attempt_answers` WRITE;
/*!40000 ALTER TABLE `attempt_answers` DISABLE KEYS */;
INSERT INTO `attempt_answers` VALUES
('0a429ac1e56cf582d3b550f2bd','DEV_EXAM_1_R1_G1_Q1','\"FALSE\"',NULL,'2026-12-18 09:25:02.394'),
('0a429ac1e56cf582d3b550f2bd','DEV_EXAM_1_R1_G1_Q2','\"TRUE\"',NULL,'2026-12-18 09:25:02.394'),
('0a429ac1e56cf582d3b550f2bd','DEV_EXAM_1_R1_G1_Q3','\"FALSE\"',NULL,'2026-12-18 09:25:02.394'),
('0a429ac1e56cf582d3b550f2bd','DEV_EXAM_1_R1_G1_Q4','\"FALSE\"',NULL,'2026-12-18 09:25:02.394'),
('0a429ac1e56cf582d3b550f2bd','DEV_EXAM_1_R1_G1_Q5','\"TRUE\"',NULL,'2026-12-18 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G1_Q1','\"TRUE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G1_Q2','\"FALSE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G1_Q3','\"NOT GIVEN\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G1_Q4','\"TRUE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G1_Q5','\"FALSE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G1_Q6','\"NOT GIVEN\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q10','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q11','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q12','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q13','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q7','\"sample answer\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q8','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R1_G2_Q9','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G1_Q14','\"FALSE\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G1_Q15','\"FALSE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G1_Q16','\"NOT GIVEN\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G1_Q17','\"FALSE\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G1_Q18','\"FALSE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G1_Q19','\"NOT GIVEN\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q20','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q21','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q22','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q23','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q24','\"sample answer\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q25','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R2_G2_Q26','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G1_Q27','\"FALSE\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G1_Q28','\"FALSE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G1_Q29','\"NOT GIVEN\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G1_Q30','\"TRUE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G1_Q31','\"FALSE\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G1_Q32','\"NOT GIVEN\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q33','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q34','\"sample answer\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q35','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q36','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q37','\"sample answer\"',0,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q38','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q39','\"bees\"',1,'2026-12-15 09:25:02.394'),
('3f685460839d013588972fc1f2','DEV_EXAM_1_R3_G2_Q40','\"bees\"',1,'2026-12-15 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q1','\"river club\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q10','\"events\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q2','\"thursday\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q3','\"seven\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q4','\"town hall\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q5','\"forty\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q6','\"water bottle\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q7','\"sample answer\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q8','\"nine\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L1_G1_Q9','\"free\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q11','\"A\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q12','\"B\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q13','\"C\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q14','\"B\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q15','\"B\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q16','\"C\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q17','\"B\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q18','\"B\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q19','\"C\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L2_G1_Q20','\"A\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q21','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q22','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q23','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q24','\"sample answer\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q25','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q26','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q27','\"sample answer\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q28','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q29','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L3_G1_Q30','\"research\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q31','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q32','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q33','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q34','\"sample answer\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q35','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q36','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q37','\"sample answer\"',0,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q38','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q39','\"scent\"',1,'2026-12-14 09:25:02.394'),
('4a472918224a5e84fcbfb642bc','DEV_EXAM_1_L4_G1_Q40','\"scent\"',1,'2026-12-14 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q1','\"river club\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q10','\"events\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q2','\"thursday\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q3','\"seven\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q4','\"town hall\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q5','\"forty\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q6','\"water bottle\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q7','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q8','\"nine\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L1_G1_Q9','\"free\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q11','\"A\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q12','\"B\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q13','\"C\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q14','\"B\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q15','\"B\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q16','\"C\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q17','\"B\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q18','\"B\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q19','\"C\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L2_G1_Q20','\"A\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q21','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q22','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q23','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q24','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q25','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q26','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q27','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q28','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q29','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L3_G1_Q30','\"research\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q31','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q32','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q33','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q34','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q35','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q36','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q37','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q38','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q39','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_L4_G1_Q40','\"scent\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G1_Q1','\"TRUE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G1_Q2','\"FALSE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G1_Q3','\"NOT GIVEN\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G1_Q4','\"TRUE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G1_Q5','\"FALSE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G1_Q6','\"NOT GIVEN\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q10','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q11','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q12','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q13','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q7','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q8','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R1_G2_Q9','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G1_Q14','\"FALSE\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G1_Q15','\"FALSE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G1_Q16','\"NOT GIVEN\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G1_Q17','\"FALSE\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G1_Q18','\"FALSE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G1_Q19','\"NOT GIVEN\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q20','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q21','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q22','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q23','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q24','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q25','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R2_G2_Q26','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G1_Q27','\"FALSE\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G1_Q28','\"FALSE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G1_Q29','\"NOT GIVEN\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G1_Q30','\"TRUE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G1_Q31','\"FALSE\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G1_Q32','\"NOT GIVEN\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q33','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q34','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q35','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q36','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q37','\"sample answer\"',0,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q38','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q39','\"bees\"',1,'2026-12-12 09:25:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_R3_G2_Q40','\"bees\"',1,'2026-12-12 09:25:02.394');
/*!40000 ALTER TABLE `attempt_answers` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `attempts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `attempts` (
  `id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `exam_id` varchar(64) NOT NULL,
  `mode` varchar(12) NOT NULL,
  `skill` varchar(10) DEFAULT NULL,
  `part_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`part_ids`)),
  `time_limit_minutes` smallint(5) unsigned DEFAULT NULL,
  `status` varchar(12) NOT NULL DEFAULT 'IN_PROGRESS',
  `current_skill` varchar(10) DEFAULT NULL,
  `finished_skills` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`finished_skills`)),
  `started_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `deadline_at` datetime(3) DEFAULT NULL,
  `submitted_at` datetime(3) DEFAULT NULL,
  `submitted_by` varchar(8) DEFAULT NULL,
  `client_seq` int(10) unsigned NOT NULL DEFAULT 0,
  `band_overall` decimal(2,1) DEFAULT NULL,
  `deleted_at` datetime(3) DEFAULT NULL,
  `seq` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seq` (`seq`),
  KEY `attempts_user_id_status_index` (`user_id`,`status`),
  KEY `attempts_user_id_exam_id_skill_mode_status_index` (`user_id`,`exam_id`,`skill`,`mode`,`status`),
  KEY `attempts_status_deadline_at_index` (`status`,`deadline_at`),
  KEY `attempts_exam_id_foreign` (`exam_id`),
  KEY `attempts_user_id_deleted_at_submitted_at_index` (`user_id`,`deleted_at`,`submitted_at`),
  KEY `attempts_status_submitted_at_index` (`status`,`submitted_at`),
  CONSTRAINT `attempts_exam_id_foreign` FOREIGN KEY (`exam_id`) REFERENCES `exams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `attempts_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10006 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `attempts` WRITE;
/*!40000 ALTER TABLE `attempts` DISABLE KEYS */;
INSERT INTO `attempts` VALUES
('0a429ac1e56cf582d3b550f2bd','f0eb4b3e7137e4f9ea9c7c5059','DEV_EXAM_1','PRACTICE','READING','[\"DEV_EXAM_1_R1\",\"DEV_EXAM_1_R2\",\"DEV_EXAM_1_R3\"]',NULL,'IN_PROGRESS','READING','[]','2026-12-18 04:05:02.394','2026-12-18 09:50:03.171',NULL,NULL,4,NULL,NULL,10004),
('3f685460839d013588972fc1f2','f0eb4b3e7137e4f9ea9c7c5059','DEV_EXAM_1','PRACTICE','READING','[\"DEV_EXAM_1_R1\",\"DEV_EXAM_1_R2\",\"DEV_EXAM_1_R3\"]',60,'GRADED','READING','[]','2026-12-15 06:05:02.394','2026-12-15 07:05:02.394','2026-12-15 07:05:02.394','USER',4,7.5,NULL,10002),
('4a472918224a5e84fcbfb642bc','d0aa715ba3f002a2e99fc11703','DEV_EXAM_1','PRACTICE','LISTENING','[\"DEV_EXAM_1_L1\",\"DEV_EXAM_1_L2\",\"DEV_EXAM_1_L3\",\"DEV_EXAM_1_L4\"]',32,'GRADED','LISTENING','[]','2026-12-14 03:05:02.394','2026-12-14 03:37:02.394','2026-12-14 03:37:02.394','USER',4,7.5,NULL,10005),
('8ece5274f0d1a627151fe5358c','f0eb4b3e7137e4f9ea9c7c5059','DEV_EXAM_1','FULL_TEST',NULL,'[\"DEV_EXAM_1_L1\",\"DEV_EXAM_1_L2\",\"DEV_EXAM_1_L3\",\"DEV_EXAM_1_L4\",\"DEV_EXAM_1_R1\",\"DEV_EXAM_1_R2\",\"DEV_EXAM_1_R3\",\"DEV_EXAM_1_W1\",\"DEV_EXAM_1_W2\",\"DEV_EXAM_1_S1\",\"DEV_EXAM_1_S2\",\"DEV_EXAM_1_S3\"]',13,'GRADED','SPEAKING','[\"LISTENING\",\"READING\",\"WRITING\",\"SPEAKING\"]','2026-12-12 07:05:02.394','2026-12-12 07:18:02.394','2026-12-12 07:18:02.394','USER',4,7.0,NULL,10001),
('97883f8c5dae8837b815e15f31','f0eb4b3e7137e4f9ea9c7c5059','DEV_EXAM_1','SIMULATION','WRITING','[\"DEV_EXAM_1_W1\",\"DEV_EXAM_1_W2\"]',60,'GRADED','WRITING','[]','2026-12-17 05:05:02.394','2026-12-17 06:05:02.394','2026-12-17 06:05:02.394','USER',4,6.0,NULL,10003);
/*!40000 ALTER TABLE `attempts` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` varchar(26) NOT NULL,
  `actor_id` varchar(26) DEFAULT NULL,
  `actor_role` varchar(16) DEFAULT NULL,
  `action` varchar(64) NOT NULL,
  `target_type` varchar(32) DEFAULT NULL,
  `target_id` varchar(64) DEFAULT NULL,
  `result` varchar(8) NOT NULL DEFAULT 'SUCCESS',
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`details`)),
  `ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(300) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `audit_logs_created_at_index` (`created_at`),
  KEY `audit_logs_action_created_at_index` (`action`,`created_at`),
  KEY `audit_logs_actor_id_created_at_index` (`actor_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
INSERT INTO `audit_logs` VALUES
('276ee2e08f879e72c6fcc37e06','dfba9f2d0664b4d1187151d987','ADMIN','CONTENT_APPROVE','content','02ba416cb7154fd60bcb933f2f','SUCCESS','{\"target_label\":\"Bài mẫu Writing Task 2 band 7.0\"}','127.0.0.1','IELTS4U Demo Seeder','2026-12-17 09:05:02.394'),
('3cd332d21bb73e7b83aa175876','dfba9f2d0664b4d1187151d987','ADMIN','EXPORT','report','reports/system','SUCCESS','{\"target_label\":\"Báo cáo hệ thống\"}','127.0.0.1','IELTS4U Demo Seeder','2026-12-16 09:05:02.394'),
('4843d7ed7bd58df887cdc00627','22a9ecb4a6885c02bbdb8b2739','MODERATOR','CONTENT_REJECT','content','b35fc3e06e6b49b54a6d108ccf','SUCCESS','{\"target_label\":\"Câu hỏi Matching chưa rõ đáp án\"}','127.0.0.1','IELTS4U Demo Seeder','2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `cache`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache` (
  `key` varchar(255) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` int(11) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `cache` WRITE;
/*!40000 ALTER TABLE `cache` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `cache_locks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache_locks` (
  `key` varchar(255) NOT NULL,
  `owner` varchar(255) NOT NULL,
  `expiration` int(11) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `cache_locks` WRITE;
/*!40000 ALTER TABLE `cache_locks` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache_locks` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `chapters`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `chapters` (
  `id` varchar(26) NOT NULL,
  `course_id` varchar(26) NOT NULL,
  `order` smallint(5) unsigned NOT NULL,
  `title` varchar(200) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `chapters_course_id_order_index` (`course_id`,`order`),
  CONSTRAINT `chapters_course_id_foreign` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `chapters` WRITE;
/*!40000 ALTER TABLE `chapters` DISABLE KEYS */;
INSERT INTO `chapters` VALUES
('457931606a31a0c97fc0367e25','5e0a2298afad6e590a6446c4dc',1,'Chiến lược đọc hiểu'),
('670ab371bc791e7a98b5f579d3','5e0a2298afad6e590a6446c4dc',2,'Từ vựng học thuật');
/*!40000 ALTER TABLE `chapters` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `chat_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_messages` (
  `id` varchar(26) NOT NULL,
  `session_id` varchar(26) NOT NULL,
  `role` varchar(10) NOT NULL,
  `content` mediumtext NOT NULL,
  `attachments` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`attachments`)),
  `usage` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`usage`)),
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `chat_messages_session_id_created_at_index` (`session_id`,`created_at`),
  CONSTRAINT `chat_messages_session_id_foreign` FOREIGN KEY (`session_id`) REFERENCES `chat_sessions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `chat_messages` WRITE;
/*!40000 ALTER TABLE `chat_messages` DISABLE KEYS */;
INSERT INTO `chat_messages` VALUES
('01MA46BKSY11ER8CGV44MQ4K7Q','ad09da838cb22e870b9c2d66ea','user','Mình nên bắt đầu từ kỹ năng nào để đạt band 6.5?','[]',NULL,'2026-12-16 08:05:02.394'),
('01MA46BKSY11ER8CGV44MQ4K7R','ad09da838cb22e870b9c2d66ea','assistant','Bạn nên ưu tiên Reading và Listening trước vì có đáp án khách quan, dễ đo tiến bộ. Sau đó luyện Writing Task 2 và Speaking Part 2.','[]','{\"input_tokens\":820,\"output_tokens\":140}','2026-12-16 08:05:02.394'),
('01MA46BKSZVB1QA506G4DRXXZ0','ad09da838cb22e870b9c2d66ea','user','Có nên làm full test ngay không?','[]',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKSZVB1QA506G4DRXXZ1','ad09da838cb22e870b9c2d66ea','assistant','Nên làm 1 full test sau 2 tuần để làm quen nhịp thi, nhưng hàng ngày vẫn luyện từng kỹ năng trước.','[]','{\"input_tokens\":900,\"output_tokens\":120}','2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `chat_messages` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `chat_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_sessions` (
  `id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `title` varchar(80) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `chat_sessions_user_id_updated_at_index` (`user_id`,`updated_at`),
  CONSTRAINT `chat_sessions_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `chat_sessions` WRITE;
/*!40000 ALTER TABLE `chat_sessions` DISABLE KEYS */;
INSERT INTO `chat_sessions` VALUES
('ad09da838cb22e870b9c2d66ea','f0eb4b3e7137e4f9ea9c7c5059','Lộ trình IELTS 6.5 trong 3 tháng','2026-12-16 08:05:02.394','2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `chat_sessions` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `comments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `comments` (
  `id` varchar(26) NOT NULL,
  `post_id` varchar(26) NOT NULL,
  `author_id` varchar(26) NOT NULL,
  `parent_id` varchar(26) DEFAULT NULL,
  `body` text NOT NULL,
  `like_count` int(10) unsigned NOT NULL DEFAULT 0,
  `reply_count` int(10) unsigned NOT NULL DEFAULT 0,
  `edited_at` datetime(3) DEFAULT NULL,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `comments_post_id_parent_id_created_at_index` (`post_id`,`parent_id`,`created_at`),
  KEY `comments_author_id_foreign` (`author_id`),
  CONSTRAINT `comments_author_id_foreign` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `comments_post_id_foreign` FOREIGN KEY (`post_id`) REFERENCES `posts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `comments` WRITE;
/*!40000 ALTER TABLE `comments` DISABLE KEYS */;
INSERT INTO `comments` VALUES
('05b5d96f8d171f3994e746cd52','dddc97f12f9ebeaaf1e7a1948a','f0eb4b3e7137e4f9ea9c7c5059','de786f9653132a36276a717fd6','Đúng rồi, FALSE là có thông tin trái ngược.',2,0,NULL,NULL,'2026-12-16 06:05:02.394'),
('38b4284e43de680e3ce2e12d47','baa76b0db13816138360c44f7b','f0eb4b3e7137e4f9ea9c7c5059',NULL,'Mình viết 4 ý rồi luyện nói thành tiếng 2 lần.',1,1,NULL,NULL,'2026-12-17 06:05:02.394'),
('427a92fc54697b53f6638e3627','baa76b0db13816138360c44f7b','0f2bc396344a39777982b73fe6','38b4284e43de680e3ce2e12d47','Cho mình hỏi nên viết dàn ý bằng tiếng Việt hay tiếng Anh?',1,0,NULL,NULL,'2026-12-17 06:05:02.394'),
('de786f9653132a36276a717fd6','dddc97f12f9ebeaaf1e7a1948a','d0aa715ba3f002a2e99fc11703',NULL,'Bài này hữu ích, mình hay nhầm NOT GIVEN với FALSE.',2,1,NULL,NULL,'2026-12-16 06:05:02.394'),
('eec56c03d34d2c7fbc1156994b','28af4bb87f7e6135c422d448ec','68e488bd6e60b0b817c117a2aa',NULL,'Bổ sung thêm collocate cho mỗi từ nhé.',2,0,NULL,NULL,'2026-12-18 06:05:02.394');
/*!40000 ALTER TABLE `comments` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `content_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `content_events` (
  `id` varchar(26) NOT NULL,
  `content_id` varchar(26) NOT NULL,
  `actor_id` varchar(26) DEFAULT NULL,
  `action` varchar(24) NOT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`details`)),
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `content_events_content_id_created_at_index` (`content_id`,`created_at`),
  CONSTRAINT `content_events_content_id_foreign` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `content_events` WRITE;
/*!40000 ALTER TABLE `content_events` DISABLE KEYS */;
INSERT INTO `content_events` VALUES
('01MA46BKPQDP0DPY7EMKDP7WEV','0c2d8e8132e9ffb0985add2450','68e488bd6e60b0b817c117a2aa','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKPRD2HZMBAWJYNEGMB9','0c2d8e8132e9ffb0985add2450','68e488bd6e60b0b817c117a2aa','SUBMITTED',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKPTSX3AQ3XEGP6WVKKR','02ba416cb7154fd60bcb933f2f','68e488bd6e60b0b817c117a2aa','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKPTSX3AQ3XEGP6WVKKS','02ba416cb7154fd60bcb933f2f','68e488bd6e60b0b817c117a2aa','SUBMITTED',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKPVBH9G718GKZ676670','02ba416cb7154fd60bcb933f2f','dfba9f2d0664b4d1187151d987','APPROVED',NULL,'2026-12-17 09:05:02.394'),
('01MA46BKPW87BZ7ER0ER58HRBE','28884dd55cea8585aa866c7161','22a9ecb4a6885c02bbdb8b2739','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKPX1G9SN1MK6V8HAXN4','28884dd55cea8585aa866c7161','22a9ecb4a6885c02bbdb8b2739','SUBMITTED',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKPY1D2TN1B2WAH5NHCQ','28884dd55cea8585aa866c7161','dfba9f2d0664b4d1187151d987','APPROVED',NULL,'2026-12-17 09:05:02.394'),
('01MA46BKPZ5HHKH9V4RVX07QNZ','b35fc3e06e6b49b54a6d108ccf','68e488bd6e60b0b817c117a2aa','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKQ09RZXWTSQRC3T7WJJ','b35fc3e06e6b49b54a6d108ccf','68e488bd6e60b0b817c117a2aa','SUBMITTED',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKQ09RZXWTSQRC3T7WJK','b35fc3e06e6b49b54a6d108ccf','dfba9f2d0664b4d1187151d987','REJECTED','{\"reason_code\":\"WRONG_ANSWER\"}','2026-12-17 09:05:02.394'),
('01MA46BKQ1HX3ZHZ87D52CZYZ0','c18518719923cc773d6b26957a','68e488bd6e60b0b817c117a2aa','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKQ28WZAB3MTSDW51B77','00fe1808bac92a84ccbcc4b285','68e488bd6e60b0b817c117a2aa','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKQ3T85DHBG16NKZ75WN','00fe1808bac92a84ccbcc4b285','68e488bd6e60b0b817c117a2aa','SUBMITTED',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKQ3T85DHBG16NKZ75WP','00fe1808bac92a84ccbcc4b285','dfba9f2d0664b4d1187151d987','APPROVED',NULL,'2026-12-17 09:05:02.394'),
('01MA46BKQ4CMBHAXEPXHRVNF15','ae805d2f4a05fbe7860f63a10d','68e488bd6e60b0b817c117a2aa','CREATED',NULL,'2026-12-15 09:05:02.394'),
('01MA46BKQ5XNJP7WA046S94M4W','ae805d2f4a05fbe7860f63a10d','68e488bd6e60b0b817c117a2aa','SUBMITTED',NULL,'2026-12-16 09:05:02.394'),
('01MA46BKQ5XNJP7WA046S94M4X','ae805d2f4a05fbe7860f63a10d','dfba9f2d0664b4d1187151d987','APPROVED',NULL,'2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `content_events` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `content_tag`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `content_tag` (
  `content_id` varchar(26) NOT NULL,
  `tag_id` varchar(26) NOT NULL,
  PRIMARY KEY (`content_id`,`tag_id`),
  KEY `content_tag_tag_id_foreign` (`tag_id`),
  CONSTRAINT `content_tag_content_id_foreign` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `content_tag_tag_id_foreign` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `content_tag` WRITE;
/*!40000 ALTER TABLE `content_tag` DISABLE KEYS */;
INSERT INTO `content_tag` VALUES
('00fe1808bac92a84ccbcc4b285','01MA46BKQ6YD2X7PKX82HYWX7D'),
('02ba416cb7154fd60bcb933f2f','01MA46BKQ6YD2X7PKX82HYWX7D'),
('02ba416cb7154fd60bcb933f2f','01MA46BKQBG8ZRDSAVN34KTMM3'),
('0c2d8e8132e9ffb0985add2450','01MA46BKQ94XHZZG5R1MM14SDT'),
('28884dd55cea8585aa866c7161','01MA46BKQ6YD2X7PKX82HYWX7D'),
('28884dd55cea8585aa866c7161','01MA46BKQ94XHZZG5R1MM14SDT'),
('ae805d2f4a05fbe7860f63a10d','01MA46BKQ94XHZZG5R1MM14SDT');
/*!40000 ALTER TABLE `content_tag` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `contents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `contents` (
  `id` varchar(26) NOT NULL,
  `type` varchar(16) NOT NULL,
  `author_id` varchar(26) NOT NULL,
  `author_role` varchar(16) NOT NULL,
  `title` varchar(120) NOT NULL,
  `skills` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`skills`)),
  `description` text DEFAULT NULL,
  `body` mediumtext DEFAULT NULL,
  `attachment_upload_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`attachment_upload_ids`)),
  `reviewer_notes` text DEFAULT NULL,
  `structured_content` longtext DEFAULT NULL,
  `copyright_confirmed` tinyint(1) NOT NULL DEFAULT 0,
  `status` varchar(10) NOT NULL DEFAULT 'DRAFT',
  `revision_of` varchar(26) DEFAULT NULL,
  `publish_at` datetime(3) DEFAULT NULL,
  `submitted_at` datetime(3) DEFAULT NULL,
  `reviewed_by` varchar(26) DEFAULT NULL,
  `escalated_by` varchar(26) DEFAULT NULL,
  `reviewed_at` datetime(3) DEFAULT NULL,
  `reject_reason_code` varchar(20) DEFAULT NULL,
  `reject_comment` text DEFAULT NULL,
  `removed_reason` varchar(500) DEFAULT NULL,
  `usage_count` int(10) unsigned NOT NULL DEFAULT 0,
  `locked_by` varchar(26) DEFAULT NULL,
  `locked_until` datetime(3) DEFAULT NULL,
  `exam_id` varchar(64) DEFAULT NULL,
  `course_id` varchar(26) DEFAULT NULL,
  `post_id` varchar(26) DEFAULT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `contents_status_type_submitted_at_index` (`status`,`type`,`submitted_at`),
  KEY `contents_author_id_status_updated_at_index` (`author_id`,`status`,`updated_at`),
  KEY `contents_author_id_index` (`author_id`),
  KEY `contents_revision_of_index` (`revision_of`),
  CONSTRAINT `contents_author_id_foreign` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `contents` WRITE;
/*!40000 ALTER TABLE `contents` DISABLE KEYS */;
INSERT INTO `contents` VALUES
('00fe1808bac92a84ccbcc4b285','COURSE','68e488bd6e60b0b817c117a2aa','CONTRIBUTOR','Khóa học Academic Reading nền tảng','[\"READING\",\"WRITING\"]',NULL,'Khóa học ngắn cho người mới bắt đầu Academic Reading.','[]',NULL,NULL,1,'APPROVED',NULL,NULL,'2026-12-16 09:05:02.394','dfba9f2d0664b4d1187151d987',NULL,'2026-12-17 09:05:02.394',NULL,NULL,NULL,0,NULL,NULL,NULL,'5e0a2298afad6e590a6446c4dc',NULL,2,'2026-12-15 09:05:02.394','2026-12-18 09:05:02.394'),
('02ba416cb7154fd60bcb933f2f','SAMPLE_ANSWER','68e488bd6e60b0b817c117a2aa','CONTRIBUTOR','Bài mẫu Writing Task 2 band 7.0','[\"WRITING\"]',NULL,'In many countries, public transport is more important than roads.\n\nThis essay argues that cities should invest in buses and trains first because they reduce congestion and pollution.','[]',NULL,NULL,1,'APPROVED',NULL,NULL,'2026-12-16 09:05:02.394','dfba9f2d0664b4d1187151d987',NULL,'2026-12-17 09:05:02.394',NULL,NULL,NULL,0,NULL,NULL,NULL,NULL,NULL,2,'2026-12-15 09:05:02.394','2026-12-17 09:05:02.394'),
('0c2d8e8132e9ffb0985add2450','QUESTION','68e488bd6e60b0b817c117a2aa','CONTRIBUTOR','Câu hỏi TFNG về đô thị xanh','[\"READING\"]','Đã soạn đủ câu, chờ kiểm duyệt.',NULL,'[]',NULL,'{\"source\":\"ACTUAL_TEST\",\"sections\":[{\"skill\":\"READING\",\"parts\":[{\"order\":1,\"title\":\"Passage\",\"stimulus\":{\"passage\":\"Text\"},\"groups\":[{\"instructions\":\"Choose the correct answer.\",\"type\":\"TFNG\",\"questions\":[{\"number\":1,\"prompt\":\"Statement 1\",\"answer_key\":{\"choice\":\"TRUE\"}},{\"number\":2,\"prompt\":\"Statement 2\",\"answer_key\":{\"choice\":\"FALSE\"}}]}]}]}]}',1,'PENDING',NULL,NULL,'2026-12-16 09:05:02.394',NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,NULL,NULL,NULL,NULL,2,'2026-12-15 09:05:02.394','2026-12-17 09:05:02.394'),
('28884dd55cea8585aa866c7161','QUESTION','22a9ecb4a6885c02bbdb8b2739','MODERATOR','Bộ câu hỏi Sentence Completion','[\"READING\",\"LISTENING\"]','Dùng lại trong bài tập khóa học.',NULL,'[]',NULL,'{\"source\":\"ACTUAL_TEST\",\"sections\":[{\"skill\":\"READING\",\"parts\":[{\"order\":1,\"title\":\"Passage\",\"stimulus\":{\"passage\":\"Text\"},\"groups\":[{\"instructions\":\"Choose the correct answer.\",\"type\":\"SENTENCE_COMPLETION\",\"questions\":[{\"number\":1,\"prompt\":\"Statement 1\",\"answer_key\":{\"accept\":[\"answer\"]}},{\"number\":2,\"prompt\":\"Statement 2\",\"answer_key\":{\"accept\":[\"result\"]}}]}]}]}]}',1,'APPROVED',NULL,NULL,'2026-12-16 09:05:02.394','dfba9f2d0664b4d1187151d987',NULL,'2026-12-17 09:05:02.394',NULL,NULL,NULL,2,NULL,NULL,NULL,NULL,NULL,2,'2026-12-15 09:05:02.394','2026-12-17 09:05:02.394'),
('ae805d2f4a05fbe7860f63a10d','POST','68e488bd6e60b0b817c117a2aa','CONTRIBUTOR','Mẹo làm dạng TFNG trong Reading','[\"READING\"]',NULL,'Mẹo TFNG:\n\n- Đọc câu hỏi trước.\n- Tìm keyword rồi paraphrase.\n- NOT GIVEN khi bài không nói rõ.','[]',NULL,NULL,1,'APPROVED',NULL,NULL,'2026-12-16 09:05:02.394','dfba9f2d0664b4d1187151d987',NULL,'2026-12-17 09:05:02.394',NULL,NULL,NULL,0,NULL,NULL,NULL,NULL,'dddc97f12f9ebeaaf1e7a1948a',2,'2026-12-15 09:05:02.394','2026-12-18 09:05:02.394'),
('b35fc3e06e6b49b54a6d108ccf','QUESTION','68e488bd6e60b0b817c117a2aa','CONTRIBUTOR','Câu hỏi Matching chưa rõ đáp án','[\"READING\"]',NULL,NULL,'[]','Đáp án câu 2 chưa khớp với passage.','{\"source\":\"ACTUAL_TEST\",\"sections\":[{\"skill\":\"READING\",\"parts\":[{\"order\":1,\"title\":\"Passage\",\"stimulus\":{\"passage\":\"Text\"},\"groups\":[{\"instructions\":\"Choose the correct answer.\",\"type\":\"TFNG\",\"questions\":[{\"number\":1,\"prompt\":\"Statement 1\",\"answer_key\":{\"choice\":\"TRUE\"}},{\"number\":2,\"prompt\":\"Statement 2\",\"answer_key\":{\"choice\":\"FALSE\"}}]}]}]}]}',1,'REJECTED',NULL,NULL,'2026-12-16 09:05:02.394','dfba9f2d0664b4d1187151d987',NULL,'2026-12-17 09:05:02.394','WRONG_ANSWER','Đáp án câu 2 chưa khớp với passage, vui lòng kiểm tra lại.',NULL,0,NULL,NULL,NULL,NULL,NULL,2,'2026-12-15 09:05:02.394','2026-12-17 09:05:02.394'),
('c18518719923cc773d6b26957a','EXAM','68e488bd6e60b0b817c117a2aa','CONTRIBUTOR','Đề Listening Part 1 nháp','[\"LISTENING\"]','Chưa có audio, đang soạn.',NULL,'[]',NULL,NULL,1,'DRAFT',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,NULL,NULL,NULL,NULL,2,'2026-12-15 09:05:02.394','2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `contents` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `conversation_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `conversation_members` (
  `conversation_id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `last_read_id` varchar(26) DEFAULT NULL,
  `last_read_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`conversation_id`,`user_id`),
  KEY `conversation_members_user_id_index` (`user_id`),
  CONSTRAINT `conversation_members_conversation_id_foreign` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `conversation_members` WRITE;
/*!40000 ALTER TABLE `conversation_members` DISABLE KEYS */;
INSERT INTO `conversation_members` VALUES
('9e536e476fd79ce3cf60294094','d0aa715ba3f002a2e99fc11703','01MA46BKSRG2DEFAM0SK7ZPQMZ','2026-12-18 08:35:02.394'),
('9e536e476fd79ce3cf60294094','f0eb4b3e7137e4f9ea9c7c5059','01MA46BKSRG2DEFAM0SK7ZPQMY','2026-12-18 06:15:02.394');
/*!40000 ALTER TABLE `conversation_members` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `conversations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `conversations` (
  `id` varchar(26) NOT NULL,
  `user_a` varchar(26) NOT NULL,
  `user_b` varchar(26) NOT NULL,
  `last_message_id` varchar(26) DEFAULT NULL,
  `last_message_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `conversations_user_a_user_b_unique` (`user_a`,`user_b`),
  KEY `conversations_user_b_index` (`user_b`),
  CONSTRAINT `conversations_user_a_foreign` FOREIGN KEY (`user_a`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `conversations_user_b_foreign` FOREIGN KEY (`user_b`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `conversations` WRITE;
/*!40000 ALTER TABLE `conversations` DISABLE KEYS */;
INSERT INTO `conversations` VALUES
('9e536e476fd79ce3cf60294094','d0aa715ba3f002a2e99fc11703','f0eb4b3e7137e4f9ea9c7c5059','01MA46BKSRG2DEFAM0SK7ZPQMZ','2026-12-18 08:35:02.394','2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `conversations` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `course_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `course_reviews` (
  `course_id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `stars` tinyint(3) unsigned NOT NULL,
  `comment` text DEFAULT NULL,
  `featured` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`course_id`,`user_id`),
  KEY `course_reviews_user_id_foreign` (`user_id`),
  CONSTRAINT `course_reviews_course_id_foreign` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `course_reviews_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `course_reviews` WRITE;
/*!40000 ALTER TABLE `course_reviews` DISABLE KEYS */;
INSERT INTO `course_reviews` VALUES
('5e0a2298afad6e590a6446c4dc','d0aa715ba3f002a2e99fc11703',4,'Muốn thêm bài Listening.',0,'2026-12-16 09:05:02.394','2026-12-16 09:05:02.394'),
('5e0a2298afad6e590a6446c4dc','f0eb4b3e7137e4f9ea9c7c5059',5,'Bài học ngắn gọn, flashcard rất hữu ích.',1,'2026-12-17 09:05:02.394','2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `course_reviews` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `courses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `courses` (
  `id` varchar(26) NOT NULL,
  `author_id` varchar(26) NOT NULL,
  `content_id` varchar(26) DEFAULT NULL,
  `revision_of` varchar(26) DEFAULT NULL,
  `title` varchar(120) NOT NULL,
  `short_description` varchar(300) DEFAULT NULL,
  `description` mediumtext DEFAULT NULL,
  `learn_points` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`learn_points`)),
  `level` varchar(16) DEFAULT NULL,
  `skills` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`skills`)),
  `cover_key` varchar(255) DEFAULT NULL,
  `status` varchar(10) NOT NULL DEFAULT 'DRAFT',
  `published_at` datetime(3) DEFAULT NULL,
  `enroll_count` int(10) unsigned NOT NULL DEFAULT 0,
  `rating_sum` int(10) unsigned NOT NULL DEFAULT 0,
  `rating_count` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `courses_status_published_at_index` (`status`,`published_at`),
  KEY `courses_author_id_index` (`author_id`),
  KEY `courses_revision_of_index` (`revision_of`),
  CONSTRAINT `courses_author_id_foreign` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `courses` WRITE;
/*!40000 ALTER TABLE `courses` DISABLE KEYS */;
INSERT INTO `courses` VALUES
('5e0a2298afad6e590a6446c4dc','68e488bd6e60b0b817c117a2aa','00fe1808bac92a84ccbcc4b285',NULL,'Academic Reading nền tảng','Chiến lược đọc nhanh và từ vựng học thuật cho người mới.','Khóa học ngắn giúp bạn:\n\n- Skimming và scanning passage.\n- Nhận diện dạng câu hỏi.\n- Học 20 từ vựng Academic thường gặp.','[\"\\u0110\\u1ecdc l\\u01b0\\u1edbt t\\u00ecm \\u00fd ch\\u00ednh\",\"X\\u1eed l\\u00fd d\\u1ea1ng TFNG\\/Sentence Completion\",\"M\\u1edf r\\u1ed9ng Academic Word List\"]','BEGINNER','[\"READING\",\"WRITING\"]','courses/demo/academic-reading.png','PUBLISHED','2026-12-13 09:05:02.394',2,9,2,'2026-12-11 09:05:02.394','2026-12-13 09:05:02.394');
/*!40000 ALTER TABLE `courses` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `email_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_tokens` (
  `id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `type` varchar(20) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expires_at` datetime(3) NOT NULL,
  `used_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `email_tokens_token_hash_unique` (`token_hash`),
  KEY `email_tokens_user_id_type_index` (`user_id`,`type`),
  CONSTRAINT `email_tokens_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `email_tokens` WRITE;
/*!40000 ALTER TABLE `email_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `email_tokens` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `enrollments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `enrollments` (
  `user_id` varchar(26) NOT NULL,
  `course_id` varchar(26) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `last_lesson_at` datetime(3) DEFAULT NULL,
  `last_lesson_id` varchar(26) DEFAULT NULL,
  PRIMARY KEY (`user_id`,`course_id`),
  KEY `enrollments_course_id_foreign` (`course_id`),
  CONSTRAINT `enrollments_course_id_foreign` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `enrollments_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `enrollments` WRITE;
/*!40000 ALTER TABLE `enrollments` DISABLE KEYS */;
INSERT INTO `enrollments` VALUES
('d0aa715ba3f002a2e99fc11703','5e0a2298afad6e590a6446c4dc','2026-12-12 09:05:02.394','2026-12-17 09:05:02.394','1011fc9abb5290abfda4629701'),
('f0eb4b3e7137e4f9ea9c7c5059','5e0a2298afad6e590a6446c4dc','2026-12-12 09:05:02.394','2026-12-16 09:05:02.394','5923f8b21dc0d78415786d3acf');
/*!40000 ALTER TABLE `enrollments` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `exam_parts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `exam_parts` (
  `id` varchar(64) NOT NULL,
  `section_id` varchar(64) NOT NULL,
  `order` smallint(5) unsigned NOT NULL,
  `title` varchar(200) NOT NULL,
  `stimulus` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`stimulus`)),
  `timing` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`timing`)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `exam_parts_section_id_order_unique` (`section_id`,`order`),
  CONSTRAINT `exam_parts_section_id_foreign` FOREIGN KEY (`section_id`) REFERENCES `exam_sections` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `exam_parts` WRITE;
/*!40000 ALTER TABLE `exam_parts` DISABLE KEYS */;
INSERT INTO `exam_parts` VALUES
('DEV_EXAM_1_L1','DEV_EXAM_1_LISTENING',1,'Part 1','{}',NULL),
('DEV_EXAM_1_L2','DEV_EXAM_1_LISTENING',2,'Part 2','{}',NULL),
('DEV_EXAM_1_L3','DEV_EXAM_1_LISTENING',3,'Part 3','{}',NULL),
('DEV_EXAM_1_L4','DEV_EXAM_1_LISTENING',4,'Part 4','{}',NULL),
('DEV_EXAM_1_R1','DEV_EXAM_1_READING',1,'Passage 1','{\"passage\":\"Reading Passage 1: City Gardens\\n\\nA. Urban gardens have spread rapidly in many cities over the last two decades. Residents use small plots to grow vegetables, herbs and flowers.\\n\\nB. Researchers note that these gardens reduce local temperatures and support pollinating insects such as bees and butterflies.\\n\\nC. However, access to land remains limited, and many gardeners depend on temporary agreements with landowners.\"}',NULL),
('DEV_EXAM_1_R2','DEV_EXAM_1_READING',2,'Passage 2','{\"passage\":\"Reading Passage 2: City Gardens\\n\\nA. Urban gardens have spread rapidly in many cities over the last two decades. Residents use small plots to grow vegetables, herbs and flowers.\\n\\nB. Researchers note that these gardens reduce local temperatures and support pollinating insects such as bees and butterflies.\\n\\nC. However, access to land remains limited, and many gardeners depend on temporary agreements with landowners.\"}',NULL),
('DEV_EXAM_1_R3','DEV_EXAM_1_READING',3,'Passage 3','{\"passage\":\"Reading Passage 3: City Gardens\\n\\nA. Urban gardens have spread rapidly in many cities over the last two decades. Residents use small plots to grow vegetables, herbs and flowers.\\n\\nB. Researchers note that these gardens reduce local temperatures and support pollinating insects such as bees and butterflies.\\n\\nC. However, access to land remains limited, and many gardeners depend on temporary agreements with landowners.\"}',NULL),
('DEV_EXAM_1_S1','DEV_EXAM_1_SPEAKING',1,'Part 1: Introduction and Interview','{}','{\"prepSeconds\":0,\"answerSeconds\":30}'),
('DEV_EXAM_1_S2','DEV_EXAM_1_SPEAKING',2,'Part 2: Long Turn','{\"cueCard\":{\"topic\":\"Describe a place in your city that you enjoy visiting.\",\"points\":[\"where it is\",\"how often you go there\",\"what you do there\",\"and explain why you enjoy visiting it\"]}}','{\"prepSeconds\":60,\"answerSeconds\":120}'),
('DEV_EXAM_1_S3','DEV_EXAM_1_SPEAKING',3,'Part 3: Discussion','{}','{\"prepSeconds\":0,\"answerSeconds\":45}'),
('DEV_EXAM_1_W1','DEV_EXAM_1_WRITING',1,'Task 1','{\"prompt\":\"The chart below shows the number of bicycle trips per day in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.\",\"imageKey\":\"exam_media\\/DEV_EXAM_1\\/task1.png\"}',NULL),
('DEV_EXAM_1_W2','DEV_EXAM_1_WRITING',2,'Task 2','{\"prompt\":\"Some people believe that cities should invest more in public transport than in roads. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.\"}',NULL),
('DEV_EXAM_2_P1','DEV_EXAM_2_R',1,'Passage 1','{\"passage\":\"Urban gardens have become common in many cities. They help residents grow food and support pollinators.\"}',NULL);
/*!40000 ALTER TABLE `exam_parts` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `exam_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `exam_reviews` (
  `exam_id` varchar(64) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `stars` tinyint(3) unsigned NOT NULL,
  `comment` text DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`exam_id`,`user_id`),
  KEY `exam_reviews_user_id_foreign` (`user_id`),
  CONSTRAINT `exam_reviews_exam_id_foreign` FOREIGN KEY (`exam_id`) REFERENCES `exams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `exam_reviews_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `exam_reviews` WRITE;
/*!40000 ALTER TABLE `exam_reviews` DISABLE KEYS */;
INSERT INTO `exam_reviews` VALUES
('DEV_EXAM_1','0f2bc396344a39777982b73fe6',5,'Mới làm nhưng giao diện dễ dùng.','2026-12-15 09:05:02.394','2026-12-15 09:05:02.394'),
('DEV_EXAM_1','d0aa715ba3f002a2e99fc11703',4,'Listening hơi nhanh, phần Reading ổn.','2026-12-16 09:05:02.394','2026-12-16 09:05:02.394'),
('DEV_EXAM_1','f0eb4b3e7137e4f9ea9c7c5059',5,'Đề kỹ thuật, đủ 4 kỹ năng để luyện flow.','2026-12-17 09:05:02.394','2026-12-17 09:05:02.394'),
('DEV_EXAM_2','22a9ecb4a6885c02bbdb8b2739',4,'Ổn để luyện kỹ thuật.','2026-12-14 09:05:02.394','2026-12-14 09:05:02.394'),
('DEV_EXAM_2','68e488bd6e60b0b817c117a2aa',5,'Dạng TFNG bám sát đề thật.','2026-12-15 09:05:02.394','2026-12-15 09:05:02.394'),
('DEV_EXAM_2','d0aa715ba3f002a2e99fc11703',5,'Reading passage ngắn gọn, câu hỏi rõ.','2026-12-17 09:05:02.394','2026-12-17 09:05:02.394'),
('DEV_EXAM_2','f0eb4b3e7137e4f9ea9c7c5059',4,'Nên thêm giải thích đáp án.','2026-12-16 09:05:02.394','2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `exam_reviews` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `exam_sections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `exam_sections` (
  `id` varchar(64) NOT NULL,
  `exam_id` varchar(64) NOT NULL,
  `skill` varchar(10) NOT NULL,
  `duration_minutes` smallint(5) unsigned NOT NULL,
  `audio_key` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `exam_sections_exam_id_skill_unique` (`exam_id`,`skill`),
  CONSTRAINT `exam_sections_exam_id_foreign` FOREIGN KEY (`exam_id`) REFERENCES `exams` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `exam_sections` WRITE;
/*!40000 ALTER TABLE `exam_sections` DISABLE KEYS */;
INSERT INTO `exam_sections` VALUES
('DEV_EXAM_1_LISTENING','DEV_EXAM_1','LISTENING',32,'exam_media/DEV_EXAM_1/listening.mp3'),
('DEV_EXAM_1_READING','DEV_EXAM_1','READING',60,NULL),
('DEV_EXAM_1_SPEAKING','DEV_EXAM_1','SPEAKING',13,NULL),
('DEV_EXAM_1_WRITING','DEV_EXAM_1','WRITING',60,NULL),
('DEV_EXAM_2_R','DEV_EXAM_2','READING',60,NULL);
/*!40000 ALTER TABLE `exam_sections` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `exams`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `exams` (
  `id` varchar(64) NOT NULL,
  `title` varchar(200) NOT NULL,
  `source` varchar(32) NOT NULL,
  `status` varchar(12) NOT NULL DEFAULT 'DRAFT',
  `cover_key` varchar(255) DEFAULT NULL,
  `published_at` datetime(3) DEFAULT NULL,
  `rating_sum` int(10) unsigned NOT NULL DEFAULT 0,
  `rating_count` int(10) unsigned NOT NULL DEFAULT 0,
  `attempt_count` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `exams_status_published_at_index` (`status`,`published_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `exams` WRITE;
/*!40000 ALTER TABLE `exams` DISABLE KEYS */;
INSERT INTO `exams` VALUES
('DEV_EXAM_1','ĐỀ MẪU KỸ THUẬT - Test 1','ACTUAL_TEST','PUBLISHED','exam_media/DEV_EXAM_1/cover.png','2026-12-18 09:05:03.095',14,3,5,'2026-12-18 09:05:03.095','2026-12-18 09:05:03.095'),
('DEV_EXAM_2','ĐỀ MẪU KỸ THUẬT - Test 2 (Reading)','ACTUAL_TEST','PUBLISHED','exam_media/DEV_EXAM_2/cover.png','2026-12-16 09:05:02.394',18,4,0,'2026-12-15 09:05:02.394','2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `exams` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `failed_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `failed_jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `failed_jobs` WRITE;
/*!40000 ALTER TABLE `failed_jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `failed_jobs` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `flashcard_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `flashcard_reviews` (
  `user_id` varchar(26) NOT NULL,
  `card_id` varchar(26) NOT NULL,
  `ease` double NOT NULL DEFAULT 2.5,
  `interval_days` smallint(5) unsigned NOT NULL DEFAULT 0,
  `repetitions` smallint(5) unsigned NOT NULL DEFAULT 0,
  `due_at` datetime(3) NOT NULL,
  `reviewed_at` datetime(3) NOT NULL,
  PRIMARY KEY (`user_id`,`card_id`),
  KEY `flashcard_reviews_user_id_due_at_index` (`user_id`,`due_at`),
  KEY `flashcard_reviews_card_id_foreign` (`card_id`),
  CONSTRAINT `flashcard_reviews_card_id_foreign` FOREIGN KEY (`card_id`) REFERENCES `flashcards` (`id`) ON DELETE CASCADE,
  CONSTRAINT `flashcard_reviews_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `flashcard_reviews` WRITE;
/*!40000 ALTER TABLE `flashcard_reviews` DISABLE KEYS */;
INSERT INTO `flashcard_reviews` VALUES
('d0aa715ba3f002a2e99fc11703','9ba814e19845c0687c4c935d68',2.5,1,1,'2026-12-17 09:05:02.394','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','3954dc50c1bc0b7b313a5e90ca',2.5,5,5,'2026-12-20 09:05:02.394','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','9ba814e19845c0687c4c935d68',2.5,2,2,'2026-12-17 09:05:02.394','2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `flashcard_reviews` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `flashcards`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `flashcards` (
  `id` varchar(26) NOT NULL,
  `lesson_id` varchar(26) NOT NULL,
  `order` smallint(5) unsigned NOT NULL,
  `front` varchar(500) NOT NULL,
  `phonetic` varchar(120) DEFAULT NULL,
  `back` text NOT NULL,
  `example` text DEFAULT NULL,
  `synonyms` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`synonyms`)),
  `audio_upload_id` varchar(26) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `flashcards_lesson_id_order_index` (`lesson_id`,`order`),
  CONSTRAINT `flashcards_lesson_id_foreign` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `flashcards` WRITE;
/*!40000 ALTER TABLE `flashcards` DISABLE KEYS */;
INSERT INTO `flashcards` VALUES
('0a90774aa3735b5062614b4971','5923f8b21dc0d78415786d3acf',4,'compelling (adj.)','/kəmˈpel.ɪŋ/','Thuyết phục, hấp dẫn — compelling','A compelling argument.','[\"convincing\",\"persuasive\"]',NULL),
('159a3cc9c6dd6d0b0a25b70c7c','5923f8b21dc0d78415786d3acf',6,'deteriorate (v.)','/dɪˈtɪə.ri.ə.reɪt/','Xấu đi, suy giảm — deteriorate','Air quality deteriorated.','[\"worsen\",\"decline\"]',NULL),
('3954dc50c1bc0b7b313a5e90ca','5923f8b21dc0d78415786d3acf',2,'mitigate (v.)','/ˈmɪt.ɪ.ɡeɪt/','Giảm nhẹ, làm giảm tác động — mitigate','Planting trees mitigates pollution.','[\"reduce\",\"alleviate\"]',NULL),
('45c1252f92b893750901038b5d','96dde0649c2b7e0532ee769c95',2,'carry out (v.p.)',NULL,'Tiến hành','Carry out the survey.','[\"conduct\",\"perform\"]',NULL),
('4afd762722bb9b8ef0d39901df','96dde0649c2b7e0532ee769c95',3,'point out (v.p.)',NULL,'Chỉ ra','She pointed out the error.','[\"indicate\",\"mention\"]',NULL),
('6534b5404ccdf1e4b01d204db9','5923f8b21dc0d78415786d3acf',5,'scrutinize (v.)','/ˈskruː.tɪ.naɪz/','Xem xét kỹ — scrutinize','Scrutinize the data carefully.','[\"examine\",\"inspect\"]',NULL),
('9ba814e19845c0687c4c935d68','5923f8b21dc0d78415786d3acf',1,'ambiguous (adj.)','/ˈæm.bɪ.ɡjuːəs/','Không rõ ràng, có nhiều cách hiểu — ambiguous','The answer was ambiguous.','[\"unclear\",\"vague\"]',NULL),
('b7177e60398e4584310a874cb3','96dde0649c2b7e0532ee769c95',1,'look into (v.p.)',NULL,'Điều tra, xem xét','We will look into the issue.','[\"investigate\",\"examine\"]',NULL),
('dd954657f45ef7ec798862226d','96dde0649c2b7e0532ee769c95',4,'come across (v.p.)',NULL,'Tình cờ gặp','I came across an old book.','[\"find\",\"encounter\"]',NULL),
('eca55352edd81d426f86ac49a7','5923f8b21dc0d78415786d3acf',3,'ubiquitous (adj.)','/juːˈbɪk.wɪ.təs/','Có mặt khắp nơi — ubiquitous','Smartphones are ubiquitous.','[\"common\",\"widespread\"]',NULL);
/*!40000 ALTER TABLE `flashcards` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `friend_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `friend_requests` (
  `id` varchar(26) NOT NULL,
  `from_id` varchar(26) NOT NULL,
  `to_id` varchar(26) NOT NULL,
  `status` varchar(10) NOT NULL DEFAULT 'PENDING',
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `responded_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `friend_requests_to_id_status_created_at_index` (`to_id`,`status`,`created_at`),
  KEY `friend_requests_from_id_status_created_at_index` (`from_id`,`status`,`created_at`),
  CONSTRAINT `friend_requests_from_id_foreign` FOREIGN KEY (`from_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `friend_requests_to_id_foreign` FOREIGN KEY (`to_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `friend_requests` WRITE;
/*!40000 ALTER TABLE `friend_requests` DISABLE KEYS */;
INSERT INTO `friend_requests` VALUES
('98b867b483244ba1339fc1a892','0f2bc396344a39777982b73fe6','f0eb4b3e7137e4f9ea9c7c5059','PENDING','2026-12-18 03:05:02.394',NULL);
/*!40000 ALTER TABLE `friend_requests` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `friendships`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `friendships` (
  `user_a` varchar(26) NOT NULL,
  `user_b` varchar(26) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`user_a`,`user_b`),
  KEY `friendships_user_b_index` (`user_b`),
  CONSTRAINT `friendships_user_a_foreign` FOREIGN KEY (`user_a`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `friendships_user_b_foreign` FOREIGN KEY (`user_b`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `friendships` WRITE;
/*!40000 ALTER TABLE `friendships` DISABLE KEYS */;
INSERT INTO `friendships` VALUES
('d0aa715ba3f002a2e99fc11703','f0eb4b3e7137e4f9ea9c7c5059','2026-12-10 09:05:02.394');
/*!40000 ALTER TABLE `friendships` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `ip_blocks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `ip_blocks` (
  `id` varchar(26) NOT NULL,
  `cidr` varchar(64) NOT NULL,
  `reason` varchar(500) NOT NULL,
  `expires_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(26) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `ip_blocks` WRITE;
/*!40000 ALTER TABLE `ip_blocks` DISABLE KEYS */;
/*!40000 ALTER TABLE `ip_blocks` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `job_batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `job_batches` (
  `id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `job_batches` WRITE;
/*!40000 ALTER TABLE `job_batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `job_batches` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(255) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` tinyint(3) unsigned NOT NULL,
  `reserved_at` int(10) unsigned DEFAULT NULL,
  `available_at` int(10) unsigned NOT NULL,
  `created_at` int(10) unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `jobs` WRITE;
/*!40000 ALTER TABLE `jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `jobs` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `learning_days`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `learning_days` (
  `user_id` varchar(26) NOT NULL,
  `day` date NOT NULL,
  PRIMARY KEY (`user_id`,`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `learning_days` WRITE;
/*!40000 ALTER TABLE `learning_days` DISABLE KEYS */;
INSERT INTO `learning_days` VALUES
('0f2bc396344a39777982b73fe6','2026-12-17'),
('0f2bc396344a39777982b73fe6','2026-12-18'),
('d0aa715ba3f002a2e99fc11703','2026-12-15'),
('d0aa715ba3f002a2e99fc11703','2026-12-16'),
('d0aa715ba3f002a2e99fc11703','2026-12-17'),
('d0aa715ba3f002a2e99fc11703','2026-12-18'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-12'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-13'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-14'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-15'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-16'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-17'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-18');
/*!40000 ALTER TABLE `learning_days` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `learning_goals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `learning_goals` (
  `user_id` varchar(26) NOT NULL,
  `target_band` varchar(8) NOT NULL,
  `exam_date` date DEFAULT NULL,
  `current_level` varchar(32) DEFAULT NULL,
  `priority_skills` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`priority_skills`)),
  `daily_study_minutes` smallint(5) unsigned DEFAULT NULL,
  `reminder_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `reminder_time` varchar(5) DEFAULT NULL,
  `reminder_timezone` varchar(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `reminded_on` date DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `learning_goals_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `learning_goals` WRITE;
/*!40000 ALTER TABLE `learning_goals` DISABLE KEYS */;
INSERT INTO `learning_goals` VALUES
('0f2bc396344a39777982b73fe6','6.0',NULL,'A2','[\"LISTENING\"]',30,1,'20:00','Asia/Ho_Chi_Minh','2026-12-18 09:05:02.394',NULL),
('d0aa715ba3f002a2e99fc11703','6.5','2027-04-17','B2','[\"READING\",\"WRITING\"]',30,0,NULL,'Asia/Ho_Chi_Minh','2026-12-18 09:05:02.394',NULL),
('f0eb4b3e7137e4f9ea9c7c5059','7.0','2027-03-03','B1','[\"LISTENING\",\"READING\"]',60,1,'19:30','Asia/Ho_Chi_Minh','2026-12-18 09:05:02.394',NULL);
/*!40000 ALTER TABLE `learning_goals` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `lesson_progress`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lesson_progress` (
  `user_id` varchar(26) NOT NULL,
  `lesson_id` varchar(26) NOT NULL,
  `completed_at` datetime(3) DEFAULT NULL,
  `position_seconds` int(10) unsigned DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`user_id`,`lesson_id`),
  KEY `lesson_progress_lesson_id_foreign` (`lesson_id`),
  CONSTRAINT `lesson_progress_lesson_id_foreign` FOREIGN KEY (`lesson_id`) REFERENCES `lessons` (`id`) ON DELETE CASCADE,
  CONSTRAINT `lesson_progress_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `lesson_progress` WRITE;
/*!40000 ALTER TABLE `lesson_progress` DISABLE KEYS */;
INSERT INTO `lesson_progress` VALUES
('d0aa715ba3f002a2e99fc11703','1011fc9abb5290abfda4629701',NULL,40,'2026-12-18 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','5923f8b21dc0d78415786d3acf','2026-12-16 09:05:02.394',NULL,'2026-12-16 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','af4e26367e0476c7b831a6a4c6','2026-12-16 09:05:02.394',NULL,'2026-12-16 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','5923f8b21dc0d78415786d3acf',NULL,95,'2026-12-18 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','af4e26367e0476c7b831a6a4c6','2026-12-16 09:05:02.394',NULL,'2026-12-16 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','f342e794a04d6ab45b30c3e8db','2026-12-16 09:05:02.394',NULL,'2026-12-16 09:05:02.394');
/*!40000 ALTER TABLE `lesson_progress` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `lessons`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `lessons` (
  `id` varchar(26) NOT NULL,
  `chapter_id` varchar(26) NOT NULL,
  `source_lesson_id` varchar(26) DEFAULT NULL,
  `order` smallint(5) unsigned NOT NULL,
  `title` varchar(200) NOT NULL,
  `type` varchar(16) NOT NULL,
  `description` text DEFAULT NULL,
  `body_markdown` mediumtext DEFAULT NULL,
  `body_html` mediumtext DEFAULT NULL,
  `reading_minutes` smallint(5) unsigned DEFAULT NULL,
  `video_id` varchar(26) DEFAULT NULL,
  `subtitle_upload_id` varchar(26) DEFAULT NULL,
  `duration_seconds` int(10) unsigned DEFAULT NULL,
  `attachment_upload_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`attachment_upload_ids`)),
  `exercise` longtext DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `lessons_chapter_id_order_index` (`chapter_id`,`order`),
  CONSTRAINT `lessons_chapter_id_foreign` FOREIGN KEY (`chapter_id`) REFERENCES `chapters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `lessons` WRITE;
/*!40000 ALTER TABLE `lessons` DISABLE KEYS */;
INSERT INTO `lessons` VALUES
('1011fc9abb5290abfda4629701','670ab371bc791e7a98b5f579d3',NULL,1,'Ghi chú từ vựng chủ đề môi trường','READING','Bài học mẫu dành cho dev.','**Mục tiêu:** đọc nhanh và tìm keyword.\n\nSkimming = đọc lướt ý chính. Scanning = tìm thông tin cụ thể.','<p><strong>Mục tiêu:</strong> đọc nhanh và tìm keyword.</p>\n<p>Skimming = đọc lướt ý chính. Scanning = tìm thông tin cụ thể.</p>\n',6,NULL,NULL,NULL,'[]',NULL,'2026-12-18 09:05:02.394'),
('5923f8b21dc0d78415786d3acf','457931606a31a0c97fc0367e25',NULL,3,'Bộ thẻ Academic Word List 1','FLASHCARD_SET','Bài học mẫu dành cho dev.',NULL,NULL,NULL,NULL,NULL,NULL,'[]',NULL,'2026-12-18 09:05:02.394'),
('96dde0649c2b7e0532ee769c95','670ab371bc791e7a98b5f579d3',NULL,2,'Phrasal verbs thông dụng','FLASHCARD_SET','Bài học mẫu dành cho dev.',NULL,NULL,NULL,NULL,NULL,NULL,'[]',NULL,'2026-12-18 09:05:02.394'),
('af4e26367e0476c7b831a6a4c6','457931606a31a0c97fc0367e25',NULL,1,'Skimming & Scanning trong Reading','READING','Bài học mẫu dành cho dev.','**Mục tiêu:** đọc nhanh và tìm keyword.\n\nSkimming = đọc lướt ý chính. Scanning = tìm thông tin cụ thể.','<p><strong>Mục tiêu:</strong> đọc nhanh và tìm keyword.</p>\n<p>Skimming = đọc lướt ý chính. Scanning = tìm thông tin cụ thể.</p>\n',8,NULL,NULL,NULL,'[]',NULL,'2026-12-18 09:05:02.394'),
('f342e794a04d6ab45b30c3e8db','457931606a31a0c97fc0367e25',NULL,2,'Bài tập nhận diện dạng câu hỏi','EXERCISE','Bài học mẫu dành cho dev.',NULL,NULL,NULL,NULL,NULL,NULL,'[]','{\"questions\":[{\"id\":\"q1\",\"type\":\"TFNG\",\"prompt\":\"The passage mainly discusses urban transport.\",\"answer_key\":{\"choice\":\"FALSE\"},\"explanation\":\"B\\u00e0i n\\u00f3i v\\u1ec1 gardens, kh\\u00f4ng ph\\u1ea3i transport.\"},{\"id\":\"q2\",\"type\":\"MCQ_SINGLE\",\"prompt\":\"What do urban gardens support?\",\"options\":[\"Pollinators\",\"Traffic\",\"Parking\"],\"answer_key\":{\"choice\":\"Pollinators\"},\"explanation\":\"B\\u00e0i c\\u00f3 nh\\u1eafc pollinating insects.\"},{\"id\":\"q3\",\"type\":\"SENTENCE_COMPLETION\",\"prompt\":\"Residents use small plots to grow vegetables, herbs and ______.\",\"word_limit\":1,\"answer_key\":{\"accept\":[\"flowers\"]},\"explanation\":\"\\u0110\\u00e1p \\u00e1n n\\u1eb1m trong \\u0111o\\u1ea1n A.\"}],\"library_ids\":[\"28884dd55cea8585aa866c7161\",\"02ba416cb7154fd60bcb933f2f\"]}','2026-12-18 09:05:02.394');
/*!40000 ALTER TABLE `lessons` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `likes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `likes` (
  `user_id` varchar(26) NOT NULL,
  `target_type` varchar(8) NOT NULL,
  `target_id` varchar(26) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`user_id`,`target_type`,`target_id`),
  CONSTRAINT `likes_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `likes` WRITE;
/*!40000 ALTER TABLE `likes` DISABLE KEYS */;
INSERT INTO `likes` VALUES
('0f2bc396344a39777982b73fe6','COMMENT','05b5d96f8d171f3994e746cd52','2026-12-17 09:05:02.394'),
('0f2bc396344a39777982b73fe6','POST','baa76b0db13816138360c44f7b','2026-12-17 09:05:02.394'),
('0f2bc396344a39777982b73fe6','POST','dddc97f12f9ebeaaf1e7a1948a','2026-12-17 09:05:02.394'),
('22a9ecb4a6885c02bbdb8b2739','POST','87eadd0d16cdfc53441727d672','2026-12-17 09:05:02.394'),
('22a9ecb4a6885c02bbdb8b2739','POST','baa76b0db13816138360c44f7b','2026-12-17 09:05:02.394'),
('22a9ecb4a6885c02bbdb8b2739','POST','dddc97f12f9ebeaaf1e7a1948a','2026-12-17 09:05:02.394'),
('68e488bd6e60b0b817c117a2aa','COMMENT','de786f9653132a36276a717fd6','2026-12-17 09:05:02.394'),
('68e488bd6e60b0b817c117a2aa','POST','87eadd0d16cdfc53441727d672','2026-12-17 09:05:02.394'),
('68e488bd6e60b0b817c117a2aa','POST','baa76b0db13816138360c44f7b','2026-12-17 09:05:02.394'),
('68e488bd6e60b0b817c117a2aa','POST','dddc97f12f9ebeaaf1e7a1948a','2026-12-17 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','COMMENT','427a92fc54697b53f6638e3627','2026-12-17 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','COMMENT','de786f9653132a36276a717fd6','2026-12-17 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','POST','28af4bb87f7e6135c422d448ec','2026-12-17 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','POST','87eadd0d16cdfc53441727d672','2026-12-17 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','POST','baa76b0db13816138360c44f7b','2026-12-17 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','POST','dddc97f12f9ebeaaf1e7a1948a','2026-12-17 09:05:02.394'),
('dfba9f2d0664b4d1187151d987','COMMENT','eec56c03d34d2c7fbc1156994b','2026-12-17 09:05:02.394'),
('dfba9f2d0664b4d1187151d987','POST','28af4bb87f7e6135c422d448ec','2026-12-17 09:05:02.394'),
('dfba9f2d0664b4d1187151d987','POST','87eadd0d16cdfc53441727d672','2026-12-17 09:05:02.394'),
('dfba9f2d0664b4d1187151d987','POST','baa76b0db13816138360c44f7b','2026-12-17 09:05:02.394'),
('dfba9f2d0664b4d1187151d987','POST','dddc97f12f9ebeaaf1e7a1948a','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','COMMENT','05b5d96f8d171f3994e746cd52','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','COMMENT','38b4284e43de680e3ce2e12d47','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','COMMENT','eec56c03d34d2c7fbc1156994b','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','POST','28af4bb87f7e6135c422d448ec','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','POST','baa76b0db13816138360c44f7b','2026-12-17 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','POST','dddc97f12f9ebeaaf1e7a1948a','2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `likes` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `login_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_history` (
  `id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `session_id` varchar(26) DEFAULT NULL,
  `device_name` varchar(120) NOT NULL,
  `ip` varchar(45) NOT NULL,
  `success` tinyint(1) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `login_history_user_id_created_at_index` (`user_id`,`created_at`),
  CONSTRAINT `login_history_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `login_history` WRITE;
/*!40000 ALTER TABLE `login_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `login_history` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `messages` (
  `id` varchar(26) NOT NULL,
  `conversation_id` varchar(26) NOT NULL,
  `sender_id` varchar(26) NOT NULL,
  `client_message_id` varchar(64) NOT NULL,
  `body_enc` text DEFAULT NULL,
  `attachment_upload_id` varchar(26) DEFAULT NULL,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `messages_sender_id_client_message_id_unique` (`sender_id`,`client_message_id`),
  KEY `messages_conversation_id_id_index` (`conversation_id`,`id`),
  CONSTRAINT `messages_conversation_id_foreign` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `messages` WRITE;
/*!40000 ALTER TABLE `messages` DISABLE KEYS */;
INSERT INTO `messages` VALUES
('01MA46BKSPG8PTYRSHZASVXYGZ','9e536e476fd79ce3cf60294094','d0aa715ba3f002a2e99fc11703','demo-f1','eyJpdiI6IkM5ajRWSG1ndm1rdEwvQjdRMHRvc2c9PSIsInZhbHVlIjoiSnBPQWxocWxGU3VsUGNEUnNpc1c0YzJ3cGxkNmxxK2JYd1hmYnBTb0hGUWFxUENOOXluQ3FNNjE5akNaekxvN09RZ2hFcFhEd1VkSFgzWGczQlA2NlE9PSIsIm1hYyI6IjFmMjc4ZjUxY2YwOGQxZWNhZTgxMDhkMWNlMjI3ODgwZjgyMTRkNmNlMDE4MGMwYTliZmYyNjk0YzNlMmVkN2QiLCJ0YWciOiIifQ==',NULL,NULL,'2026-12-18 06:05:02.394'),
('01MA46BKSRG2DEFAM0SK7ZPQMY','9e536e476fd79ce3cf60294094','f0eb4b3e7137e4f9ea9c7c5059','demo-l1','eyJpdiI6Ik9idmg2U1VGaFE4OEdXWmZLNjlPZFE9PSIsInZhbHVlIjoid1lqSktXRlpWdUluVUQ2ZXA3Ung2Ujk2VkZYSmVzMUtXbW5DMExtSm15THdDdnNHa0J1Ti9tbUpBbFdwVEpreTRLbjVWVnVZUEdnbWpvWE93VGxaYVE9PSIsIm1hYyI6IjgyZWUxMjM1OWY2YWY1YjRiZjY2NjNjNzAxZTYzMWFmMGI1NmNjZmVlNGU3MmE0NzYyOGNhZGI1NzgyMGI1ZTYiLCJ0YWciOiIifQ==',NULL,NULL,'2026-12-18 06:10:02.394'),
('01MA46BKSRG2DEFAM0SK7ZPQMZ','9e536e476fd79ce3cf60294094','d0aa715ba3f002a2e99fc11703','demo-f2','eyJpdiI6IjJUQm9ucXV1OC8xOVJZWGluUzhPM1E9PSIsInZhbHVlIjoicDhReVlIZWk5eTJUK1RTWVFsckNZRTUzcHQrR2tydlFoZi9UZFJsZGdOVWNxNXRoSDI5Si9GL0lsM29OT0QzampLd3djWU9QTG5lZCtpeWpvcnBKVFE9PSIsIm1hYyI6IjE2MDNhMjIyYWYwOTAzYjIyMDY2YzU3NTQ3NjMwMGI0NGVkZDVmYWQxNzRhMTA0ZjIwMjEwZTA5ZjhmZWIwMTYiLCJ0YWciOiIifQ==',NULL,NULL,'2026-12-18 08:35:02.394');
/*!40000 ALTER TABLE `messages` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `migrations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `migrations` WRITE;
/*!40000 ALTER TABLE `migrations` DISABLE KEYS */;
INSERT INTO `migrations` VALUES
(1,'0001_01_01_000001_create_cache_table',1),
(2,'0001_01_01_000002_create_jobs_table',1),
(3,'2026_11_30_000001_create_identity_tables',1),
(4,'2026_11_30_000002_create_exam_tables',1),
(5,'2026_12_01_000001_add_deleted_at_to_attempts',1),
(6,'2026_12_01_000002_create_content_tables',1),
(7,'2026_12_01_000003_create_course_tables',1),
(8,'2026_12_01_000004_course_revisions_video_progress',1),
(9,'2026_12_01_000005_content_escalation',1),
(10,'2026_12_01_000006_post_hashtags',1),
(11,'2026_12_01_000007_flashcard_phonetic_synonyms',1),
(12,'2026_12_02_000001_module5_analytics',1),
(13,'2026_12_03_000001_module6_social',1),
(14,'2026_12_04_000001_widen_posts_category',1);
/*!40000 ALTER TABLE `migrations` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `type` varchar(32) NOT NULL,
  `actor_id` varchar(26) DEFAULT NULL,
  `group_key` varchar(64) DEFAULT NULL,
  `data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`data`)),
  `read_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `notifications_user_id_created_at_index` (`user_id`,`created_at`),
  KEY `notifications_user_id_read_at_index` (`user_id`,`read_at`),
  KEY `notifications_user_id_group_key_index` (`user_id`,`group_key`),
  CONSTRAINT `notifications_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES
('01MA46BKSVT8W8A6DCKMZJ2R0E','f0eb4b3e7137e4f9ea9c7c5059','FRIEND_REQUEST_RECEIVED','0f2bc396344a39777982b73fe6',NULL,'{\"link\":\"/ban-be/loi-moi\",\"text\":\"Lê Quốc Bảo đã gửi lời mời kết bạn\"}','2026-12-18 03:15:02.394','2026-12-18 03:05:02.394'),
('01MA46BKSVT8W8A6DCKMZJ2R0F','f0eb4b3e7137e4f9ea9c7c5059','ATTEMPT_GRADED',NULL,NULL,'{\"link\":\"/lich-su/ket-qua/8ece5274f0d1a627151fe5358c/\",\"text\":\"Bài \\\"ĐỀ MẪU KỸ THUẬT - Test 1\\\" đã được chấm xong: band 7.0\"}','2026-12-17 09:15:02.394','2026-12-17 09:05:02.394'),
('01MA46BKSVT8W8A6DCKMZJ2R0G','f0eb4b3e7137e4f9ea9c7c5059','MESSAGE_RECEIVED','d0aa715ba3f002a2e99fc11703','9e536e476fd79ce3cf60294094','{\"link\":\"/tin-nhan/9e536e476fd79ce3cf60294094\",\"text_enc\":\"eyJpdiI6Ik5NbWY4VkdJOTJLTWlJTFhjcDZQS2c9PSIsInZhbHVlIjoiN25ReVBLamZCUk5jVjYraXJ4d2p2UGlJQUFENjMyMVYwZFdjdE9ycGlEZUFaUUhHMTZKRTVCZnJCbnVobkRVSFNPMHVYSkxyUFBzNW1ES2krTWd4T2c9PSIsIm1hYyI6IjhmNmY2YWQzZDA5YmY2NDgxMjhlYzU5MGE2ZGU4MWY5ZGQzNTJhZDM2OGU2N2Q0YTlmMWMzZjUyMTcyOTRkYjUiLCJ0YWciOiIifQ==\"}',NULL,'2026-12-18 08:35:02.394'),
('01MA46BKSWR4ZZQPZYX4ERRBQX','68e488bd6e60b0b817c117a2aa','CONTENT_APPROVED','dfba9f2d0664b4d1187151d987',NULL,'{\"link\":\"/dong-gop/\",\"text\":\"Nội dung \\\"Bài mẫu Writing Task 2 band 7.0\\\" của bạn đã được duyệt\"}','2026-12-17 09:15:02.394','2026-12-17 09:05:02.394'),
('01MA46BKSWR4ZZQPZYX4ERRBQY','d0aa715ba3f002a2e99fc11703','ATTEMPT_GRADED',NULL,NULL,'{\"link\":\"/lich-su/ket-qua/4a472918224a5e84fcbfb642bc/\",\"text\":\"Bài \\\"ĐỀ MẪU KỸ THUẬT - Test 1\\\" đã được chấm xong: band 7.5\"}','2026-12-15 09:15:02.394','2026-12-15 09:05:02.394');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `posts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `posts` (
  `id` varchar(26) NOT NULL,
  `author_id` varchar(26) NOT NULL,
  `content_id` varchar(26) DEFAULT NULL,
  `category` varchar(16) NOT NULL,
  `title` varchar(200) NOT NULL,
  `body_markdown` mediumtext NOT NULL,
  `body_html` mediumtext NOT NULL,
  `hashtags` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`hashtags`)),
  `cover_upload_id` varchar(26) DEFAULT NULL,
  `status` varchar(10) NOT NULL DEFAULT 'DRAFT',
  `publish_at` datetime(3) DEFAULT NULL,
  `pinned` tinyint(1) NOT NULL DEFAULT 0,
  `comments_locked` tinyint(1) NOT NULL DEFAULT 0,
  `like_count` int(10) unsigned NOT NULL DEFAULT 0,
  `comment_count` int(10) unsigned NOT NULL DEFAULT 0,
  `view_count` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `posts_status_publish_at_index` (`status`,`publish_at`),
  KEY `posts_author_id_index` (`author_id`),
  CONSTRAINT `posts_author_id_foreign` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `posts` WRITE;
/*!40000 ALTER TABLE `posts` DISABLE KEYS */;
INSERT INTO `posts` VALUES
('28af4bb87f7e6135c422d448ec','f0eb4b3e7137e4f9ea9c7c5059',NULL,'NEWS','Từ vựng hay gặp trong Academic Reading','Mình tổng hợp 10 từ hay gặp: ambiguous, mitigate, ubiquitous, compelling, scrutinize…\n\n#TừVựng','<p>Mình tổng hợp 10 từ hay gặp: ambiguous, mitigate, ubiquitous, compelling, scrutinize…</p>\n<p>#TừVựng</p>\n','[\"T\\u1eebV\\u1ef1ng\"]',NULL,'PUBLISHED','2026-12-18 09:05:02.394',0,0,3,1,54,'2026-12-17 09:05:02.394','2026-12-17 09:05:02.394'),
('87eadd0d16cdfc53441727d672','22a9ecb4a6885c02bbdb8b2739',NULL,'ANNOUNCEMENT','Cập nhật thư viện đề mẫu kỹ thuật','Đã thêm đề mẫu kỹ thuật DEV_EXAM_1 và DEV_EXAM_2 để mọi người thử luồng thi. Đây là dữ liệu dev, không phải đề thật.\n\n#ThôngBáo','<p>Đã thêm đề mẫu kỹ thuật DEV_EXAM_1 và DEV_EXAM_2 để mọi người thử luồng thi. Đây là dữ liệu dev, không phải đề thật.</p>\n<p>#ThôngBáo</p>\n','[\"Th\\u00f4ngB\\u00e1o\"]',NULL,'PUBLISHED','2026-12-17 09:05:02.394',0,0,4,0,210,'2026-12-16 09:05:02.394','2026-12-17 09:05:02.394'),
('baa76b0db13816138360c44f7b','d0aa715ba3f002a2e99fc11703',NULL,'DISCUSSION','Part 2 Speaking nên chuẩn bị cue card thế nào?','Mình thường viết dàn ý 4 gạch đầu dòng trong 1 phút chuẩn bị rồi nói theo. Các bạn chuẩn bị thế nào?\n\n#Speaking','<p>Mình thường viết dàn ý 4 gạch đầu dòng trong 1 phút chuẩn bị rồi nói theo. Các bạn chuẩn bị thế nào?</p>\n<p>#Speaking</p>\n','[\"Speaking\"]',NULL,'PUBLISHED','2026-12-16 09:05:02.394',0,0,6,2,96,'2026-12-15 09:05:02.394','2026-12-17 09:05:02.394'),
('dddc97f12f9ebeaaf1e7a1948a','68e488bd6e60b0b817c117a2aa','ae805d2f4a05fbe7860f63a10d','TIP','Mẹo làm dạng TFNG trong Reading','Mẹo TFNG:\n\n- Đọc câu hỏi trước, gạch keyword.\n- Tìm vị trí paraphrase trong passage.\n- NOT GIVEN chỉ khi bài không đề cập hoặc mâu thuẫn một phần.\n\n#Reading #TFNG','<p>Mẹo TFNG:</p>\n<ul>\n<li>Đọc câu hỏi trước, gạch keyword.</li>\n<li>Tìm vị trí paraphrase trong passage.</li>\n<li>NOT GIVEN chỉ khi bài không đề cập hoặc mâu thuẫn một phần.</li>\n</ul>\n<p>#Reading #TFNG</p>\n','[\"Reading\",\"TFNG\"]',NULL,'PUBLISHED','2026-12-15 09:05:02.394',1,0,6,2,184,'2026-12-14 09:05:02.394','2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `posts` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `question_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `question_groups` (
  `id` varchar(64) NOT NULL,
  `part_id` varchar(64) NOT NULL,
  `order` smallint(5) unsigned NOT NULL,
  `instructions` text NOT NULL,
  `type` varchar(24) NOT NULL,
  `options` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`options`)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `question_groups_part_id_order_unique` (`part_id`,`order`),
  CONSTRAINT `question_groups_part_id_foreign` FOREIGN KEY (`part_id`) REFERENCES `exam_parts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `question_groups` WRITE;
/*!40000 ALTER TABLE `question_groups` DISABLE KEYS */;
INSERT INTO `question_groups` VALUES
('DEV_EXAM_1_L1_G1','DEV_EXAM_1_L1',1,'Complete the form below. Write NO MORE THAN TWO WORDS for each answer.','FORM_COMPLETION',NULL),
('DEV_EXAM_1_L2_G1','DEV_EXAM_1_L2',1,'Choose the correct letter, A, B or C.','MCQ_SINGLE',NULL),
('DEV_EXAM_1_L3_G1','DEV_EXAM_1_L3',1,'Write ONE WORD ONLY for each answer.','SENTENCE_COMPLETION',NULL),
('DEV_EXAM_1_L4_G1','DEV_EXAM_1_L4',1,'Write ONE WORD ONLY for each answer.','SENTENCE_COMPLETION',NULL),
('DEV_EXAM_1_R1_G1','DEV_EXAM_1_R1',1,'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.','TFNG',NULL),
('DEV_EXAM_1_R1_G2','DEV_EXAM_1_R1',2,'Complete the sentences. Choose NO MORE THAN TWO WORDS from the passage.','SENTENCE_COMPLETION',NULL),
('DEV_EXAM_1_R2_G1','DEV_EXAM_1_R2',1,'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.','TFNG',NULL),
('DEV_EXAM_1_R2_G2','DEV_EXAM_1_R2',2,'Complete the sentences. Choose NO MORE THAN TWO WORDS from the passage.','SENTENCE_COMPLETION',NULL),
('DEV_EXAM_1_R3_G1','DEV_EXAM_1_R3',1,'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.','TFNG',NULL),
('DEV_EXAM_1_R3_G2','DEV_EXAM_1_R3',2,'Complete the sentences. Choose NO MORE THAN TWO WORDS from the passage.','SENTENCE_COMPLETION',NULL),
('DEV_EXAM_1_S1_G1','DEV_EXAM_1_S1',1,'Answer the questions about yourself.','SPEAKING_QUESTION',NULL),
('DEV_EXAM_1_S2_G1','DEV_EXAM_1_S2',1,'You will have 1 minute to prepare and then speak for 1–2 minutes.','SPEAKING_QUESTION',NULL),
('DEV_EXAM_1_S3_G1','DEV_EXAM_1_S3',1,'Discuss the following questions.','SPEAKING_QUESTION',NULL),
('DEV_EXAM_1_W1_G1','DEV_EXAM_1_W1',1,'You should spend about 20 minutes on this task.','WRITING_TASK',NULL),
('DEV_EXAM_1_W2_G1','DEV_EXAM_1_W2',1,'You should spend about 40 minutes on this task.','WRITING_TASK',NULL),
('DEV_EXAM_2_G1','DEV_EXAM_2_P1',1,'Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.','TFNG',NULL);
/*!40000 ALTER TABLE `question_groups` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `questions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `questions` (
  `id` varchar(64) NOT NULL,
  `group_id` varchar(64) NOT NULL,
  `number` smallint(5) unsigned NOT NULL,
  `prompt` text NOT NULL,
  `options` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`options`)),
  `answer_key` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`answer_key`)),
  `word_limit` smallint(5) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `questions_group_id_number_index` (`group_id`,`number`),
  CONSTRAINT `questions_group_id_foreign` FOREIGN KEY (`group_id`) REFERENCES `question_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `questions` WRITE;
/*!40000 ALTER TABLE `questions` DISABLE KEYS */;
INSERT INTO `questions` VALUES
('DEV_EXAM_1_L1_G1_Q1','DEV_EXAM_1_L1_G1',1,'Name of club:',NULL,'{\"accept\":[\"river club\"]}',2),
('DEV_EXAM_1_L1_G1_Q10','DEV_EXAM_1_L1_G1',10,'Website section:',NULL,'{\"accept\":[\"events\"]}',2),
('DEV_EXAM_1_L1_G1_Q2','DEV_EXAM_1_L1_G1',2,'Meeting day:',NULL,'{\"accept\":[\"thursday\"]}',2),
('DEV_EXAM_1_L1_G1_Q3','DEV_EXAM_1_L1_G1',3,'Start time:',NULL,'{\"accept\":[\"seven\"]}',2),
('DEV_EXAM_1_L1_G1_Q4','DEV_EXAM_1_L1_G1',4,'Place:',NULL,'{\"accept\":[\"town hall\"]}',2),
('DEV_EXAM_1_L1_G1_Q5','DEV_EXAM_1_L1_G1',5,'Membership fee per year:',NULL,'{\"accept\":[\"forty\"]}',2),
('DEV_EXAM_1_L1_G1_Q6','DEV_EXAM_1_L1_G1',6,'Bring:',NULL,'{\"accept\":[\"water bottle\"]}',2),
('DEV_EXAM_1_L1_G1_Q7','DEV_EXAM_1_L1_G1',7,'Contact person:',NULL,'{\"accept\":[\"anna\"]}',2),
('DEV_EXAM_1_L1_G1_Q8','DEV_EXAM_1_L1_G1',8,'Phone number ends in:',NULL,'{\"accept\":[\"nine\"]}',2),
('DEV_EXAM_1_L1_G1_Q9','DEV_EXAM_1_L1_G1',9,'Parking:',NULL,'{\"accept\":[\"free\"]}',2),
('DEV_EXAM_1_L2_G1_Q11','DEV_EXAM_1_L2_G1',11,'Statement 11 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"A\"}',NULL),
('DEV_EXAM_1_L2_G1_Q12','DEV_EXAM_1_L2_G1',12,'Statement 12 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"B\"}',NULL),
('DEV_EXAM_1_L2_G1_Q13','DEV_EXAM_1_L2_G1',13,'Statement 13 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"C\"}',NULL),
('DEV_EXAM_1_L2_G1_Q14','DEV_EXAM_1_L2_G1',14,'Statement 14 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"A\"}',NULL),
('DEV_EXAM_1_L2_G1_Q15','DEV_EXAM_1_L2_G1',15,'Statement 15 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"B\"}',NULL),
('DEV_EXAM_1_L2_G1_Q16','DEV_EXAM_1_L2_G1',16,'Statement 16 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"C\"}',NULL),
('DEV_EXAM_1_L2_G1_Q17','DEV_EXAM_1_L2_G1',17,'Statement 17 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"A\"}',NULL),
('DEV_EXAM_1_L2_G1_Q18','DEV_EXAM_1_L2_G1',18,'Statement 18 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"B\"}',NULL),
('DEV_EXAM_1_L2_G1_Q19','DEV_EXAM_1_L2_G1',19,'Statement 19 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"C\"}',NULL),
('DEV_EXAM_1_L2_G1_Q20','DEV_EXAM_1_L2_G1',20,'Statement 20 about the city tour','[\"A\",\"B\",\"C\"]','{\"choice\":\"A\"}',NULL),
('DEV_EXAM_1_L3_G1_Q21','DEV_EXAM_1_L3_G1',21,'The students agree that topic 1 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q22','DEV_EXAM_1_L3_G1',22,'The students agree that topic 2 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q23','DEV_EXAM_1_L3_G1',23,'The students agree that topic 3 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q24','DEV_EXAM_1_L3_G1',24,'The students agree that topic 4 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q25','DEV_EXAM_1_L3_G1',25,'The students agree that topic 5 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q26','DEV_EXAM_1_L3_G1',26,'The students agree that topic 6 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q27','DEV_EXAM_1_L3_G1',27,'The students agree that topic 7 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q28','DEV_EXAM_1_L3_G1',28,'The students agree that topic 8 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q29','DEV_EXAM_1_L3_G1',29,'The students agree that topic 9 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L3_G1_Q30','DEV_EXAM_1_L3_G1',30,'The students agree that topic 10 needs more ______.',NULL,'{\"accept\":[\"research\"]}',1),
('DEV_EXAM_1_L4_G1_Q31','DEV_EXAM_1_L4_G1',31,'Lecture note 1: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q32','DEV_EXAM_1_L4_G1',32,'Lecture note 2: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q33','DEV_EXAM_1_L4_G1',33,'Lecture note 3: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q34','DEV_EXAM_1_L4_G1',34,'Lecture note 4: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q35','DEV_EXAM_1_L4_G1',35,'Lecture note 5: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q36','DEV_EXAM_1_L4_G1',36,'Lecture note 6: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q37','DEV_EXAM_1_L4_G1',37,'Lecture note 7: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q38','DEV_EXAM_1_L4_G1',38,'Lecture note 8: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q39','DEV_EXAM_1_L4_G1',39,'Lecture note 9: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_L4_G1_Q40','DEV_EXAM_1_L4_G1',40,'Lecture note 10: bees use ______ to find flowers.',NULL,'{\"accept\":[\"scent\"]}',1),
('DEV_EXAM_1_R1_G1_Q1','DEV_EXAM_1_R1_G1',1,'Statement 1: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_1_R1_G1_Q2','DEV_EXAM_1_R1_G1',2,'Statement 2: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_1_R1_G1_Q3','DEV_EXAM_1_R1_G1',3,'Statement 3: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_1_R1_G1_Q4','DEV_EXAM_1_R1_G1',4,'Statement 4: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_1_R1_G1_Q5','DEV_EXAM_1_R1_G1',5,'Statement 5: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_1_R1_G1_Q6','DEV_EXAM_1_R1_G1',6,'Statement 6: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_1_R1_G2_Q10','DEV_EXAM_1_R1_G2',10,'Gardens support pollinating insects such as ______ (4).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R1_G2_Q11','DEV_EXAM_1_R1_G2',11,'Gardens support pollinating insects such as ______ (5).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R1_G2_Q12','DEV_EXAM_1_R1_G2',12,'Gardens support pollinating insects such as ______ (6).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R1_G2_Q13','DEV_EXAM_1_R1_G2',13,'Gardens support pollinating insects such as ______ (7).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R1_G2_Q7','DEV_EXAM_1_R1_G2',7,'Gardens support pollinating insects such as ______ (1).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R1_G2_Q8','DEV_EXAM_1_R1_G2',8,'Gardens support pollinating insects such as ______ (2).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R1_G2_Q9','DEV_EXAM_1_R1_G2',9,'Gardens support pollinating insects such as ______ (3).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G1_Q14','DEV_EXAM_1_R2_G1',14,'Statement 1: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_1_R2_G1_Q15','DEV_EXAM_1_R2_G1',15,'Statement 2: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_1_R2_G1_Q16','DEV_EXAM_1_R2_G1',16,'Statement 3: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_1_R2_G1_Q17','DEV_EXAM_1_R2_G1',17,'Statement 4: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_1_R2_G1_Q18','DEV_EXAM_1_R2_G1',18,'Statement 5: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_1_R2_G1_Q19','DEV_EXAM_1_R2_G1',19,'Statement 6: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_1_R2_G2_Q20','DEV_EXAM_1_R2_G2',20,'Gardens support pollinating insects such as ______ (1).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G2_Q21','DEV_EXAM_1_R2_G2',21,'Gardens support pollinating insects such as ______ (2).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G2_Q22','DEV_EXAM_1_R2_G2',22,'Gardens support pollinating insects such as ______ (3).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G2_Q23','DEV_EXAM_1_R2_G2',23,'Gardens support pollinating insects such as ______ (4).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G2_Q24','DEV_EXAM_1_R2_G2',24,'Gardens support pollinating insects such as ______ (5).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G2_Q25','DEV_EXAM_1_R2_G2',25,'Gardens support pollinating insects such as ______ (6).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R2_G2_Q26','DEV_EXAM_1_R2_G2',26,'Gardens support pollinating insects such as ______ (7).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G1_Q27','DEV_EXAM_1_R3_G1',27,'Statement 1: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_1_R3_G1_Q28','DEV_EXAM_1_R3_G1',28,'Statement 2: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_1_R3_G1_Q29','DEV_EXAM_1_R3_G1',29,'Statement 3: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_1_R3_G1_Q30','DEV_EXAM_1_R3_G1',30,'Statement 4: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_1_R3_G1_Q31','DEV_EXAM_1_R3_G1',31,'Statement 5: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_1_R3_G1_Q32','DEV_EXAM_1_R3_G1',32,'Statement 6: urban gardens reduce local temperatures.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_1_R3_G2_Q33','DEV_EXAM_1_R3_G2',33,'Gardens support pollinating insects such as ______ (1).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q34','DEV_EXAM_1_R3_G2',34,'Gardens support pollinating insects such as ______ (2).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q35','DEV_EXAM_1_R3_G2',35,'Gardens support pollinating insects such as ______ (3).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q36','DEV_EXAM_1_R3_G2',36,'Gardens support pollinating insects such as ______ (4).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q37','DEV_EXAM_1_R3_G2',37,'Gardens support pollinating insects such as ______ (5).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q38','DEV_EXAM_1_R3_G2',38,'Gardens support pollinating insects such as ______ (6).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q39','DEV_EXAM_1_R3_G2',39,'Gardens support pollinating insects such as ______ (7).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_R3_G2_Q40','DEV_EXAM_1_R3_G2',40,'Gardens support pollinating insects such as ______ (8).',NULL,'{\"accept\":[\"bees\",\"butterflies\"]}',2),
('DEV_EXAM_1_S1_G1_Q1','DEV_EXAM_1_S1_G1',1,'Do you work or are you a student?',NULL,NULL,NULL),
('DEV_EXAM_1_S1_G1_Q2','DEV_EXAM_1_S1_G1',2,'What do you like to do in your free time?',NULL,NULL,NULL),
('DEV_EXAM_1_S1_G1_Q3','DEV_EXAM_1_S1_G1',3,'How often do you use public transport?',NULL,NULL,NULL),
('DEV_EXAM_1_S2_G1_Q1','DEV_EXAM_1_S2_G1',1,'Describe a place in your city that you enjoy visiting.',NULL,NULL,NULL),
('DEV_EXAM_1_S3_G1_Q1','DEV_EXAM_1_S3_G1',1,'Why do people enjoy spending time in public places?',NULL,NULL,NULL),
('DEV_EXAM_1_S3_G1_Q2','DEV_EXAM_1_S3_G1',2,'How could cities make public spaces more attractive?',NULL,NULL,NULL),
('DEV_EXAM_2_Q1','DEV_EXAM_2_G1',1,'Statement 1: urban gardens support pollinators.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_2_Q10','DEV_EXAM_2_G1',10,'Statement 10: urban gardens support pollinators.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_2_Q2','DEV_EXAM_2_G1',2,'Statement 2: urban gardens support pollinators.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_2_Q3','DEV_EXAM_2_G1',3,'Statement 3: urban gardens support pollinators.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_2_Q4','DEV_EXAM_2_G1',4,'Statement 4: urban gardens support pollinators.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_2_Q5','DEV_EXAM_2_G1',5,'Statement 5: urban gardens support pollinators.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_2_Q6','DEV_EXAM_2_G1',6,'Statement 6: urban gardens support pollinators.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL),
('DEV_EXAM_2_Q7','DEV_EXAM_2_G1',7,'Statement 7: urban gardens support pollinators.',NULL,'{\"choice\":\"TRUE\"}',NULL),
('DEV_EXAM_2_Q8','DEV_EXAM_2_G1',8,'Statement 8: urban gardens support pollinators.',NULL,'{\"choice\":\"FALSE\"}',NULL),
('DEV_EXAM_2_Q9','DEV_EXAM_2_G1',9,'Statement 9: urban gardens support pollinators.',NULL,'{\"choice\":\"NOT GIVEN\"}',NULL);
/*!40000 ALTER TABLE `questions` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `refresh_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `refresh_tokens` (
  `id` varchar(26) NOT NULL,
  `session_id` varchar(26) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `expires_at` datetime(3) NOT NULL,
  `used_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `refresh_tokens_token_hash_unique` (`token_hash`),
  KEY `refresh_tokens_session_id_foreign` (`session_id`),
  CONSTRAINT `refresh_tokens_session_id_foreign` FOREIGN KEY (`session_id`) REFERENCES `sessions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `refresh_tokens` WRITE;
/*!40000 ALTER TABLE `refresh_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `refresh_tokens` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `reports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `reports` (
  `id` varchar(26) NOT NULL,
  `reporter_id` varchar(26) NOT NULL,
  `target_type` varchar(8) NOT NULL,
  `target_id` varchar(64) NOT NULL,
  `target_owner_id` varchar(26) DEFAULT NULL,
  `target_title` varchar(200) DEFAULT NULL,
  `reason_code` varchar(20) NOT NULL,
  `detail` text DEFAULT NULL,
  `status` varchar(10) NOT NULL DEFAULT 'OPEN',
  `resolved_action` varchar(16) DEFAULT NULL,
  `resolved_by` varchar(26) DEFAULT NULL,
  `resolution_note` text DEFAULT NULL,
  `resolved_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `reports_reporter_id_target_type_target_id_unique` (`reporter_id`,`target_type`,`target_id`),
  KEY `reports_status_target_type_target_id_index` (`status`,`target_type`,`target_id`),
  CONSTRAINT `reports_reporter_id_foreign` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `reports` WRITE;
/*!40000 ALTER TABLE `reports` DISABLE KEYS */;
INSERT INTO `reports` VALUES
('283b38b574e34c7cf3d1ec80c8','f0eb4b3e7137e4f9ea9c7c5059','POST','baa76b0db13816138360c44f7b','d0aa715ba3f002a2e99fc11703','Part 2 Speaking nên chuẩn bị cue card thế nào?','SPAM_HARASSMENT','Nội dung demo để kiểm tra hàng chờ báo cáo.','OPEN',NULL,NULL,NULL,NULL,'2026-12-18 04:05:02.394'),
('933cc257dacb9e1b4b5dc139e2','0f2bc396344a39777982b73fe6','COMMENT','eec56c03d34d2c7fbc1156994b','68e488bd6e60b0b817c117a2aa',NULL,'OTHER','Báo cáo đã xử lý mẫu.','RESOLVED','DISMISS','22a9ecb4a6885c02bbdb8b2739','Không vi phạm.','2026-12-18 07:05:02.394','2026-12-17 09:05:02.394');
/*!40000 ALTER TABLE `reports` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `security_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `security_events` (
  `id` varchar(26) NOT NULL,
  `type` varchar(32) NOT NULL,
  `user_id` varchar(26) DEFAULT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`details`)),
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `security_events_type_created_at_index` (`type`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `security_events` WRITE;
/*!40000 ALTER TABLE `security_events` DISABLE KEYS */;
/*!40000 ALTER TABLE `security_events` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `id` varchar(26) NOT NULL,
  `user_id` varchar(26) NOT NULL,
  `device_fingerprint` varchar(128) NOT NULL,
  `device_name` varchar(120) NOT NULL,
  `ip` varchar(45) NOT NULL,
  `location` varchar(120) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `last_active_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `absolute_expires_at` datetime(3) NOT NULL,
  `revoked_at` datetime(3) DEFAULT NULL,
  `revoke_reason` varchar(32) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_revoked_at_index` (`user_id`,`revoked_at`),
  CONSTRAINT `sessions_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `sessions` WRITE;
/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `skill_results`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `skill_results` (
  `attempt_id` varchar(26) NOT NULL,
  `skill` varchar(10) NOT NULL,
  `band` decimal(2,1) DEFAULT NULL,
  `correct` smallint(5) unsigned DEFAULT NULL,
  `total` smallint(5) unsigned DEFAULT NULL,
  `criteria` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`criteria`)),
  `feedback` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`feedback`)),
  `ai_generated` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`attempt_id`,`skill`),
  CONSTRAINT `skill_results_attempt_id_foreign` FOREIGN KEY (`attempt_id`) REFERENCES `attempts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `skill_results` WRITE;
/*!40000 ALTER TABLE `skill_results` DISABLE KEYS */;
INSERT INTO `skill_results` VALUES
('3f685460839d013588972fc1f2','READING',7.5,33,40,NULL,NULL,0,'2026-12-18 09:05:02.394'),
('4a472918224a5e84fcbfb642bc','LISTENING',7.5,33,40,NULL,NULL,0,'2026-12-18 09:05:02.394'),
('8ece5274f0d1a627151fe5358c','LISTENING',7.5,33,40,NULL,NULL,0,'2026-12-18 09:05:02.394'),
('8ece5274f0d1a627151fe5358c','READING',7.5,33,40,NULL,NULL,0,'2026-12-18 09:05:02.394'),
('8ece5274f0d1a627151fe5358c','SPEAKING',6.0,NULL,NULL,'{\"fluency\":{\"band\":6,\"comment\":\"\\u0110\\u1ea1t m\\u1ee9c kh\\u00e1, c\\u1ea7n luy\\u1ec7n th\\u00eam \\u0111\\u1ed9 d\\u00e0i c\\u00e2u tr\\u1ea3 l\\u1eddi.\"},\"lexical\":{\"band\":6.5,\"comment\":\"T\\u1eeb v\\u1ef1ng \\u0111\\u1ee7 cho ch\\u1ee7 \\u0111\\u1ec1 quen.\"},\"grammar\":{\"band\":6,\"comment\":\"\\u0110\\u1ea1t m\\u1ee9c kh\\u00e1, c\\u1ea7n luy\\u1ec7n th\\u00eam \\u0111\\u1ed9 d\\u00e0i c\\u00e2u tr\\u1ea3 l\\u1eddi.\"},\"pronunciation\":{\"band\":5.5,\"comment\":\"\\u01af\\u1edbc l\\u01b0\\u1ee3ng t\\u1eeb \\u0111\\u1ed9 tin c\\u1eady nh\\u1eadn d\\u1ea1ng gi\\u1ecdng n\\u00f3i.\"}}','{\"per_part\":[{\"part\":1,\"band\":6.5,\"comment\":\"T\\u1ed1t\"},{\"part\":2,\"band\":5.5,\"comment\":\"C\\u1ea7n d\\u00e0i h\\u01a1n\"},{\"part\":3,\"band\":6,\"comment\":\"\\u1ed4n\"}],\"comment\":\"Speaking c\\u1ea7n n\\u00f3i \\u0111\\u1ee7 gi\\u1edd v\\u00e0 m\\u1edf r\\u1ed9ng \\u00fd.\",\"strengths\":[\"Part 1 t\\u1ef1 nhi\\u00ean\"],\"improvements\":[\"Part 2 thi\\u1ebfu chi ti\\u1ebft\"],\"suggestions\":[\"Luy\\u1ec7n cue card 1 ph\\u00fat chu\\u1ea9n b\\u1ecb\"]}',1,'2026-12-18 09:05:02.394'),
('8ece5274f0d1a627151fe5358c','WRITING',6.0,NULL,NULL,NULL,'{\"comment\":\"B\\u00e0i vi\\u1ebft \\u0111\\u1ea1t y\\u00eau c\\u1ea7u nh\\u01b0ng c\\u1ea7n m\\u1edf r\\u1ed9ng d\\u1eabn ch\\u1ee9ng v\\u00e0 li\\u00ean k\\u1ebft \\u00fd r\\u00f5 h\\u01a1n.\",\"tasks\":[{\"task_id\":\"DEV_EXAM_1_W1\",\"band\":6},{\"task_id\":\"DEV_EXAM_1_W2\",\"band\":6.5}]}',1,'2026-12-18 09:05:02.394'),
('97883f8c5dae8837b815e15f31','WRITING',6.0,NULL,NULL,NULL,'{\"comment\":\"B\\u00e0i vi\\u1ebft \\u0111\\u1ea1t y\\u00eau c\\u1ea7u nh\\u01b0ng c\\u1ea7n m\\u1edf r\\u1ed9ng d\\u1eabn ch\\u1ee9ng v\\u00e0 li\\u00ean k\\u1ebft \\u00fd r\\u00f5 h\\u01a1n.\",\"tasks\":[{\"task_id\":\"DEV_EXAM_1_W1\",\"band\":6},{\"task_id\":\"DEV_EXAM_1_W2\",\"band\":6.5}]}',1,'2026-12-18 09:05:02.394');
/*!40000 ALTER TABLE `skill_results` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `speaking_recordings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `speaking_recordings` (
  `attempt_id` varchar(26) NOT NULL,
  `question_id` varchar(64) NOT NULL,
  `upload_id` varchar(26) NOT NULL,
  `duration_ms` int(10) unsigned NOT NULL,
  `transcript` text DEFAULT NULL,
  `words` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`words`)),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`attempt_id`,`question_id`),
  CONSTRAINT `speaking_recordings_attempt_id_foreign` FOREIGN KEY (`attempt_id`) REFERENCES `attempts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `speaking_recordings` WRITE;
/*!40000 ALTER TABLE `speaking_recordings` DISABLE KEYS */;
/*!40000 ALTER TABLE `speaking_recordings` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `key` varchar(64) NOT NULL,
  `value` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`value`)),
  `updated_by` varchar(26) DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `system_settings` WRITE;
/*!40000 ALTER TABLE `system_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `system_settings` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `tags`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tags` (
  `id` varchar(26) NOT NULL,
  `name` varchar(50) NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `tags_name_unique` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `tags` WRITE;
/*!40000 ALTER TABLE `tags` DISABLE KEYS */;
INSERT INTO `tags` VALUES
('01MA46BKQ6YD2X7PKX82HYWX7D','IELTS','2026-12-18 09:05:02.394'),
('01MA46BKQ94XHZZG5R1MM14SDT','Reading','2026-12-18 09:05:02.394'),
('01MA46BKQBG8ZRDSAVN34KTMM3','Writing','2026-12-18 09:05:02.394');
/*!40000 ALTER TABLE `tags` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `uploads`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `uploads` (
  `id` varchar(26) NOT NULL,
  `owner_id` varchar(26) NOT NULL,
  `purpose` varchar(20) NOT NULL,
  `status` varchar(10) NOT NULL,
  `mime` varchar(100) NOT NULL,
  `size` int(10) unsigned NOT NULL,
  `storage_key` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `sha256` char(64) NOT NULL,
  `referenced_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `uploads_owner_id_created_at_index` (`owner_id`,`created_at`),
  KEY `uploads_referenced_at_created_at_index` (`referenced_at`,`created_at`),
  CONSTRAINT `uploads_owner_id_foreign` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `uploads` WRITE;
/*!40000 ALTER TABLE `uploads` DISABLE KEYS */;
INSERT INTO `uploads` VALUES
('40b3d40abeea2c172b800c50cb','68e488bd6e60b0b817c117a2aa','AVATAR','READY','image/png',293,'avatars/demo/contributor.png','avatar.png','58bc9e9c76ee8e187bd76b640bd046a03fa9809d61c7fc00160175bce4cac789','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('a811b37823649b8b6ac4c6ee9a','d0aa715ba3f002a2e99fc11703','AVATAR','READY','image/png',294,'avatars/demo/friend.png','avatar.png','115186cc41e795f80a8a5738c69b3ff325957205cc006fb942fa474c8185010f','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('bd17ff5b3360b6f55fc351920f','f0eb4b3e7137e4f9ea9c7c5059','AVATAR','READY','image/png',294,'avatars/demo/learner.png','avatar.png','ceef5d0fd9ed1ad182098313609c8e95db03292f3ef2defa8a9078f619049b6e','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394');
/*!40000 ALTER TABLE `uploads` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `user_activity_days`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_activity_days` (
  `user_id` varchar(26) NOT NULL,
  `day` date NOT NULL,
  PRIMARY KEY (`user_id`,`day`),
  KEY `user_activity_days_day_index` (`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `user_activity_days` WRITE;
/*!40000 ALTER TABLE `user_activity_days` DISABLE KEYS */;
INSERT INTO `user_activity_days` VALUES
('0f2bc396344a39777982b73fe6','2026-12-17'),
('0f2bc396344a39777982b73fe6','2026-12-18'),
('22a9ecb4a6885c02bbdb8b2739','2026-12-17'),
('22a9ecb4a6885c02bbdb8b2739','2026-12-18'),
('68e488bd6e60b0b817c117a2aa','2026-12-16'),
('68e488bd6e60b0b817c117a2aa','2026-12-17'),
('68e488bd6e60b0b817c117a2aa','2026-12-18'),
('d0aa715ba3f002a2e99fc11703','2026-12-15'),
('d0aa715ba3f002a2e99fc11703','2026-12-16'),
('d0aa715ba3f002a2e99fc11703','2026-12-17'),
('d0aa715ba3f002a2e99fc11703','2026-12-18'),
('dfba9f2d0664b4d1187151d987','2026-12-14'),
('dfba9f2d0664b4d1187151d987','2026-12-15'),
('dfba9f2d0664b4d1187151d987','2026-12-16'),
('dfba9f2d0664b4d1187151d987','2026-12-17'),
('dfba9f2d0664b4d1187151d987','2026-12-18'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-12'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-13'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-14'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-15'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-16'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-17'),
('f0eb4b3e7137e4f9ea9c7c5059','2026-12-18');
/*!40000 ALTER TABLE `user_activity_days` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` varchar(26) NOT NULL,
  `user_code` varchar(20) NOT NULL,
  `email` varchar(254) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `full_name` varchar(100) NOT NULL,
  `display_name` varchar(100) DEFAULT NULL,
  `birth_date` date DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `avatar_key` varchar(255) DEFAULT NULL,
  `role` varchar(16) NOT NULL DEFAULT 'USER',
  `status` varchar(24) NOT NULL DEFAULT 'PENDING_VERIFICATION',
  `token_version` int(10) unsigned NOT NULL DEFAULT 0,
  `email_verified_at` datetime(3) DEFAULT NULL,
  `locked_until` datetime(3) DEFAULT NULL,
  `lock_reason` varchar(500) DEFAULT NULL,
  `signup_ip` varchar(45) DEFAULT NULL,
  `flagged_signup_ip` tinyint(1) NOT NULL DEFAULT 0,
  `last_active_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_user_code_unique` (`user_code`),
  UNIQUE KEY `users_email_unique` (`email`),
  KEY `users_role_index` (`role`),
  KEY `users_signup_ip_index` (`signup_ip`),
  KEY `users_created_at_index` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
('0f2bc396344a39777982b73fe6','DRQS03','requester@ielts4u.test','$argon2id$v=19$m=65536,t=3,p=1$S21qS0NCb0x4N1RGRG9qSw$g+CBd4YpEuFKX3uxMTf4VKCxr8Ey8uNYGX2R4kvzgyU','Lê Quốc Bảo','Quốc Bảo',NULL,'Mới bắt đầu ôn IELTS.',NULL,'USER','ACTIVE',0,'2026-12-18 09:05:02.394',NULL,NULL,'127.0.0.1',0,'2026-12-18 08:20:02.394','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('22a9ecb4a6885c02bbdb8b2739','DMOD05','moderator@ielts4u.test','$argon2id$v=19$m=65536,t=3,p=1$S21qS0NCb0x4N1RGRG9qSw$g+CBd4YpEuFKX3uxMTf4VKCxr8Ey8uNYGX2R4kvzgyU','Đỗ Thị Mai','Mai',NULL,'Kiểm duyệt nội dung.',NULL,'MODERATOR','ACTIVE',0,'2026-12-18 09:05:02.394',NULL,NULL,'127.0.0.1',0,'2026-12-18 08:20:02.394','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('68e488bd6e60b0b817c117a2aa','DCTB04','contributor@ielts4u.test','$argon2id$v=19$m=65536,t=3,p=1$S21qS0NCb0x4N1RGRG9qSw$g+CBd4YpEuFKX3uxMTf4VKCxr8Ey8uNYGX2R4kvzgyU','Phạm Lan Hương','Lan Hương',NULL,'Đóng góp đề và bài mẫu cho cộng đồng.','avatars/demo/contributor.png','CONTRIBUTOR','ACTIVE',0,'2026-12-18 09:05:02.394',NULL,NULL,'127.0.0.1',0,'2026-12-18 08:20:02.394','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('d0aa715ba3f002a2e99fc11703','DFRN02','friend@ielts4u.test','$argon2id$v=19$m=65536,t=3,p=1$S21qS0NCb0x4N1RGRG9qSw$g+CBd4YpEuFKX3uxMTf4VKCxr8Ey8uNYGX2R4kvzgyU','Trần Thu Hà','Thu Hà',NULL,'Thích Reading và từ vựng học thuật.','avatars/demo/friend.png','USER','ACTIVE',0,'2026-12-18 09:05:02.394',NULL,NULL,'127.0.0.1',0,'2026-12-18 09:05:02.394','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('dfba9f2d0664b4d1187151d987','DADM06','admin@ielts4u.test','$argon2id$v=19$m=65536,t=3,p=1$S21qS0NCb0x4N1RGRG9qSw$g+CBd4YpEuFKX3uxMTf4VKCxr8Ey8uNYGX2R4kvzgyU','Quản Trị Viên','Admin',NULL,'Quản trị hệ thống.',NULL,'ADMIN','ACTIVE',0,'2026-12-18 09:05:02.394',NULL,NULL,'127.0.0.1',0,'2026-12-18 08:20:02.394','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394'),
('f0eb4b3e7137e4f9ea9c7c5059','DLRN01','learner@ielts4u.test','$argon2id$v=19$m=65536,t=3,p=1$S21qS0NCb0x4N1RGRG9qSw$g+CBd4YpEuFKX3uxMTf4VKCxr8Ey8uNYGX2R4kvzgyU','Nguyễn Minh Anh','Minh Anh','2002-04-15','Đang luyện IELTS Academic, mục tiêu band 7.0.','avatars/demo/learner.png','USER','ACTIVE',0,'2026-12-18 09:05:02.394',NULL,NULL,'127.0.0.1',0,'2026-12-18 09:05:02.394','2026-12-18 09:05:02.394','2026-12-18 09:05:02.394');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `videos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `videos` (
  `id` varchar(26) NOT NULL,
  `owner_id` varchar(26) NOT NULL,
  `status` varchar(12) NOT NULL DEFAULT 'UPLOADING',
  `progress` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `size` bigint(20) unsigned NOT NULL,
  `received` bigint(20) unsigned NOT NULL DEFAULT 0,
  `original_name` varchar(255) DEFAULT NULL,
  `source_key` varchar(255) DEFAULT NULL,
  `hls_prefix` varchar(255) DEFAULT NULL,
  `duration_seconds` int(10) unsigned DEFAULT NULL,
  `error` text DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `videos_owner_id_foreign` (`owner_id`),
  CONSTRAINT `videos_owner_id_foreign` FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `videos` WRITE;
/*!40000 ALTER TABLE `videos` DISABLE KEYS */;
/*!40000 ALTER TABLE `videos` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `visits`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `visits` (
  `id` varchar(26) NOT NULL,
  `client_id` char(32) NOT NULL,
  `page_views` int(10) unsigned NOT NULL DEFAULT 1,
  `started_at` datetime(3) NOT NULL,
  `last_seen_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `visits_started_at_index` (`started_at`),
  KEY `visits_client_id_last_seen_at_index` (`client_id`,`last_seen_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `visits` WRITE;
/*!40000 ALTER TABLE `visits` DISABLE KEYS */;
INSERT INTO `visits` VALUES
('01ba3cd31d80447fc662da05bd','915c411ac0649f973a9d06749311690b',6,'2026-12-14 21:05:02.394','2026-12-14 21:12:02.394'),
('09a95a8f8c16986c4e5cdefd38','f4a2cdd0918533920812c0d51d2b415b',8,'2026-12-12 19:05:02.394','2026-12-12 19:14:02.394'),
('268fcffc6bcd67a290a8b112fc','3e2e5d08ecef55a7310b774dc888b075',4,'2026-12-16 23:05:02.394','2026-12-16 23:10:02.394'),
('3d49ae6c98bd79479ccd66a3cf','7a9e29df70718306a683e45bc13f0cff',3,'2026-12-10 17:05:02.394','2026-12-10 17:16:02.394'),
('4d1c2aaeec0faded1bb9136694','2f822b533a89f08b0f79bb131658c182',5,'2026-12-08 23:05:02.394','2026-12-08 23:18:02.394'),
('548f888d10710e6a2e5c39d729','bda95c26e1617c5c17297584d90b7aa5',3,'2026-12-18 00:05:02.394','2026-12-18 00:09:02.394'),
('5ed3dda4c2f38bba5ac9ef12e2','cd7f00068a69872cd469e17feccf5bce',5,'2026-12-15 22:05:02.394','2026-12-15 22:11:02.394'),
('739a299e65bd298bafc819e04b','aa2c11e81b4f3ba5e6e3c83dda80a425',7,'2026-12-06 21:05:02.394','2026-12-06 21:09:02.394'),
('7ad8fe1f56bf45561588c402cd','d668fb6e3668004b9b1becbb1c109ffc',6,'2026-12-07 22:05:02.394','2026-12-07 22:19:02.394'),
('8ebc3e44b12c60d5280c257c62','5bbdadb23b8bd16f3cf0c0586926d9f9',8,'2026-12-05 20:05:02.394','2026-12-05 20:10:02.394'),
('8f9a426e5d73098608aae348a7','42b509e8629a62c0c8eda48a22168ee7',4,'2026-12-10 00:05:02.394','2026-12-10 00:17:02.394'),
('a423bf79e4feedb4b1239d3686','1adbca12a789f1121d445856c1f71d20',9,'2026-12-04 19:05:02.394','2026-12-04 19:11:02.394'),
('cf9c3ee59fa9bb20e894b5d167','6abadd5b19fcb8453154f244bf250b88',7,'2026-12-13 20:05:02.394','2026-12-13 20:13:02.394'),
('f3f3262ee7de46f960fa232936','56be2bbd8b9670fa0b76b9f509d166b7',9,'2026-12-11 18:05:02.394','2026-12-11 18:15:02.394');
/*!40000 ALTER TABLE `visits` ENABLE KEYS */;
UNLOCK TABLES;
DROP TABLE IF EXISTS `writing_answers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `writing_answers` (
  `attempt_id` varchar(26) NOT NULL,
  `part_id` varchar(64) NOT NULL,
  `text` mediumtext NOT NULL,
  `handwriting_upload_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`handwriting_upload_ids`)),
  `ocr_status` varchar(8) NOT NULL DEFAULT 'NONE',
  `ocr_text` mediumtext DEFAULT NULL,
  `ocr_confidence` double DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`attempt_id`,`part_id`),
  CONSTRAINT `writing_answers_attempt_id_foreign` FOREIGN KEY (`attempt_id`) REFERENCES `attempts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `writing_answers` WRITE;
/*!40000 ALTER TABLE `writing_answers` DISABLE KEYS */;
INSERT INTO `writing_answers` VALUES
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_W1','The chart compares bicycle trips in a city from 2000 to 2020. Overall, cycling increased steadily, especially after 2010. The number of trips rose from about 20 thousand to nearly 90 thousand. Commuters were the largest group throughout the period.','[]','NONE',NULL,NULL,'2026-12-18 09:05:02.394'),
('8ece5274f0d1a627151fe5358c','DEV_EXAM_1_W2','In many countries, public transport is considered more important than roads because it reduces traffic and pollution. I agree with this view because buses and trains can carry many passengers efficiently. However, cities still need good roads for emergency services and deliveries.','[]','NONE',NULL,NULL,'2026-12-18 09:05:02.394'),
('97883f8c5dae8837b815e15f31','DEV_EXAM_1_W1','The chart compares bicycle trips in a city from 2000 to 2020. Overall, cycling increased steadily, especially after 2010. The number of trips rose from about 20 thousand to nearly 90 thousand. Commuters were the largest group throughout the period.','[]','NONE',NULL,NULL,'2026-12-18 09:05:02.394'),
('97883f8c5dae8837b815e15f31','DEV_EXAM_1_W2','In many countries, public transport is considered more important than roads because it reduces traffic and pollution. I agree with this view because buses and trains can carry many passengers efficiently. However, cities still need good roads for emergency services and deliveries.','[]','NONE',NULL,NULL,'2026-12-18 09:05:02.394');
/*!40000 ALTER TABLE `writing_answers` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

