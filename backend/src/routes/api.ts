import { requestProvesAdmin } from "../services/sessionService";
import {
  getCatalogKindController,
  getLancamentosController,
  getTopPlaylistsController,
} from "../controllers/catalogController";
import { getUserMeController } from "../controllers/userController";
import {
  chartsApiController,
  debugRealtimeCoversController,
} from "../controllers/chartsController";
import { chartsIngestController } from "../controllers/chartsIngestController";
import { getPlaylistsEmpirePlayController } from "../controllers/playlistsEmpirePlayController";
import {
  getAcervoRevistasController,
  createAcervoRevistaController,
  updateAcervoRevistaController,
  getAcervoEntrevistasController,
  createAcervoEntrevistaController,
} from "../controllers/acervoController";
import {
  getMetacriticRankingController,
  forcarAtualizacaoMetacriticController,
} from "../controllers/metacriticController";
import {
  corrigirPrestigioAssistirTvDuplicado,
  restaurarPrestigioAteData,
  corrigirPrestigioAssistirTvPorJanela,
} from "../services/prestigioService";
import { reconstruirRegistroDesdeCorte, reconciliarTudoAditivo } from "../controllers/reconciliacaoRegistroController";
import {
  getPitchforkController,
  getPitchforkComentariosController,
  createPitchforkComentarioController,
  togglePitchforkCurtidaController,
  getPitchforkMesesController,
  getPitchforkArquivoController,
} from "../controllers/pitchforkController";
import { getNivelController } from "../controllers/nivelController";
import {
  createCommentController,
  rechavearComentarios,
  getCommentsController,
  toggleCommentReactionController,
  editCommentController,
  getAtividadeRecenteController,
  getMeusComentariosController,
  getForumResumoController,
} from "../controllers/forumController";
import {
  listarBibliotecaController,
  salvarBibliotecaController,
  removerBibliotecaController,
} from "../controllers/bibliotecaController";
import {
  getNotificacoesController,
  marcarNotificacoesLidasController,
  marcarNotificacaoLidaController,
  getPreferenciasNotificacaoController,
  diagNotificacoesController,
  backfillNotificacoesForumController,
  salvarPreferenciasNotificacaoController,
  inscreverPushController,
  desinscreverPushController,
} from "../controllers/notificacoesController";
import {
  criarVideoPendenteEmpireTvController,
  getEmpireTvPendentesController,
  publicarVideoEmpireTvController,
} from "../controllers/gestaoEmpireTvController";
import {
  createAlbumController,
  createSongController,
  createVideoController,
  getAlbumFaixasController,
  getMeusAlbunsController,
  getMusicasEmChartController,
  getAlbunsEmChartController,
  getFaixasSemAlbumController,
  getFaixasPendentesController,
  reordenarAlbumFaixasController,
  substituirAlbumController,
  uploadDriveController,
  updateFaixaLetraController,
  updateFaixaLetraSincronizadaController,
  publicarFaixaPendenteController,
  diagnosticoMusicaController,
  backfillVinculoVideoController,
  adminFixVernissageEdicaoChartsController,
} from "../controllers/gestaoController";
import { adminDumpLinhasMusicasController } from "../controllers/adminDumpLinhasMusicasController";
import { adminDiagFaixasSamanthaController } from "../controllers/adminDiagFaixasSamanthaController";
import { adminRelancarFaixasFaltantesPreSaveController } from "../controllers/adminRelancarFaixasFaltantesPreSaveController";
import { adminFixDuplicataItsOverController } from "../controllers/adminFixDuplicataItsOverController";
import { adminDiagEdicaoChartsItsOverController } from "../controllers/adminDiagEdicaoChartsItsOverController";
import { adminFixCodigosFaltantesSamanthaController } from "../controllers/adminFixCodigosFaltantesSamanthaController";
import { adminDiagJustinoAlbunsController } from "../controllers/adminDiagJustinoAlbunsController";
import { adminDiagAlbumAmandaBrokneController } from "../controllers/adminDiagAlbumAmandaBrokneController";
import { adminFixAlbumAmandaBrokneController } from "../controllers/adminFixAlbumAmandaBrokneController";
import { adminFixPresaveBonusSamanthaController } from "../controllers/adminFixPresaveBonusSamanthaController";
import { adminBackfillTracklistAmandaBrokneController } from "../controllers/adminBackfillTracklistAmandaBrokneController";
import { adminMergeAlbunsAmandaBrokneController } from "../controllers/adminMergeAlbunsAmandaBrokneController";
import { adminTestarFestivalInscricaoController } from "../controllers/adminTestarFestivalInscricaoController";
import { adminDumpLinhasAlbunsController } from "../controllers/adminDumpLinhasAlbunsController";
import { adminDiagMatchAlbunsController } from "../controllers/adminDiagMatchAlbunsController";
import { adminReverterFaixasMarcoController } from "../controllers/adminReverterFaixasMarcoController";
import { adminDiagFolliaComentarioController } from "../controllers/adminDiagFolliaComentarioController";
import { adminTesteForumFolliaController } from "../controllers/adminTesteForumFolliaController";
import {
  getReleasesForEditController,
  updateReleaseController,
} from "../controllers/editController";
import {
  marcarPendenteController,
  excluirTopicoController,
  restaurarTopicoExcluidoController,
} from "../controllers/adminForumActionsController";
import {
  getExtraMaterialController,
  saveExtraMaterialController,
} from "../controllers/extraMaterialController";
import {
  getEmpirePlayHomeController,
  getEmpirePlayMusicasController,
  getEmpirePlayVideosController,
  getEmpirePlayAlbunsController,
  getEmpirePlayForumTopicController,
  getEmpirePlayUserController,
  getEmpirePlayLancamentosRecentesController,
} from "../controllers/empirePlayController";
import { reportVideoIssueController } from "../controllers/reportVideoController";
import { reportWrongContentController } from "../controllers/reportWrongContentController";
import { adminFixOrphanCommentsController } from "../controllers/adminFixOrphanCommentsController";
import { adminFixAlbumArtistController } from "../controllers/adminFixAlbumArtistController";
import { adminFixLegacyVideoTitlesController } from "../controllers/adminFixLegacyVideoTitlesController";
import {
  loginController,
  adminImpersonarController,
  updateProfileController,
  trocarSenhaController,
  authHeartbeatController,
  adminListarUsuariosController,
  adminAcaoUsuarioController,
} from "../controllers/authController";
import { barrarSeBloqueado } from "../services/acessoRevogadoService";
import {
  getMeusArtistasNomesController,
  getArtistasDisponiveisController,
  vincularArtistaController,
  criarArtistaController,
  getArtistInfoController,
  setArtistFotoController,
  setArtistBiografiaController,
  setArtistCapaController,
  getAllArtistasController,
  rescisaoController,
} from "../controllers/artistasController";
import { calcularFortunaChartsController } from "../controllers/fortunaChartsController";
import {
  getProgramasTVController,
  registrarPresencaTVController,
  listarPresencaTVController,
  processarParticipacaoTV,
  corrigirRegistroReprocessamentoTV,
  registrarEventoTransmissaoController,
  registrarEventoAdminController,
  kickHlsTesteController,
  lerEventoAdminController,
  criarEnqueteChatController,
  votarEnqueteChatController,
  encerrarEnqueteChatController,
  listarEnquetesChatController,
  votantesEnqueteChatController,
} from "../controllers/tvController";
import {
  betaEstadoController,
  betaEscolhaController,
  betaBoasVindasController,
  betaReporteController,
  betaReportesController,
  betaReporteStatusController,
  betaConfigGetController,
  betaConfigPostController,
} from "../controllers/betaController";
import { registrarUsoController, resumoUsoController } from "../controllers/usoController";
import { registroAlbumFaixasAdminController } from "../controllers/registroAlbumFaixasAdminController";
import {
  getRedCarpetFeedController,
  createRedCarpetPostController,
  curtirRedCarpetPostController,
  getRedCarpetRankingController,
  deleteRedCarpetPostController,
  listarGaleriaRedCarpetController,
} from "../controllers/redCarpetController";
import {
  denunciarMensagemController,
  gravarLembreteController,
  listarLembretesController,
  tirarReacaoController,
} from "../controllers/tvSalaController";
import { enviarMensagemChatController } from "../controllers/tvChatController";
import { getEnqueteController, responderEnqueteController } from "../controllers/enqueteController";
import {
  getPontosController,
  salvarPontoCelulaController,
  distribuirPontosAleatorioController,
  limparPontoCelulaController,
  listarValoresPontoController,
} from "../controllers/pontoController";
import {
  getInvestimentosController,
  iniciarInvestimentoController,
  investirPlaylistController,
  limparInvestimentoController,
} from "../controllers/playlistsInvestimentoController";
import {
  listTvChatGifsController,
  registrarUsoGifController,
} from "../controllers/tvChatGifsController";
import {
  getPremiacoesAwardsController,
  getPremiacoesCategoriasController,
  postPremiacoesPreencherController,
} from "../controllers/premiacoesController";
import {
  listarPremiacoesIndicarController,
  listarCategoriasIndicarController,
  listarCandidatosIndicarController,
  criarIndicacaoController,
  listarMinhasIndicacoesController,
  removerIndicacaoController,
  popupVmaStatusController,
  popupVmaDismissController,
  adminPopupVmaResetController,
  adminPopupVmaLimparTudoController,
  adminDumpPremiacaoController,
} from "../controllers/indicacoesController";
import {
  getFestivalInscricaoController,
  postFestivalInscricaoController,
  popupFestivalStatusController,
  popupFestivalDismissController,
} from "../controllers/festivaisController";
import {
  listarPremiacoesVotacaoController,
  listarCategoriasVotacaoController,
  listarIndicadosVotacaoController,
  registrarNotaVotacaoController,
  registrarVotoVotacaoController,
  statusTermoVotoController,
  aceitarTermoVotoController,
  popupVotacaoStatusController,
  popupVotacaoDismissController,
  adminPopupVotacaoResetController,
} from "../controllers/votacaoController";
import {
  statusPerformanceController,
  responderPerformanceController,
  pendentesPerformanceController,
  enviarPerformanceController,
} from "../controllers/performanceController";
import {
  getAwardsListController,
  getAwardDetalheController,
  getArtistAwardsController,
  getAwardsFlatController,
} from "../controllers/awardsController";
import { adminFillGrammy2026Controller } from "../controllers/adminFillGrammy2026Controller";
import { adminFixBoulangerieAudioController } from "../controllers/adminFixBoulangerieAudioController";
import { adminFixDuplicataInvestimentoController } from "../controllers/adminFixDuplicataInvestimentoController";
import { adminDiagMaxGorghanBannerController } from "../controllers/adminDiagMaxGorghanBannerController";
import { adminDiagTurneArtistaController } from "../controllers/adminDiagTurneArtistaController";
import { adminDiagInfosActsController } from "../controllers/adminDiagInfosActsController";
import { adminDiagSemanasChartController } from "../controllers/adminDiagSemanasChartController";
import { adminDiagComentariosController } from "../controllers/adminDiagComentariosController";
import { adminBackfillTopicIdsController } from "../controllers/adminBackfillTopicIdsController";
import { adminDiagComentarioPerdidoController } from "../controllers/adminDiagComentarioPerdidoController";
import { adminFixComentarioAuditLogJulyHugoController } from "../controllers/adminFixComentarioAuditLogController";
import { adminDiagBannerOpcoesController } from "../controllers/adminDiagBannerOpcoesController";
import { adminDiagTamanhoDadosController } from "../controllers/adminDiagTamanhoDadosController";
import { adminMigrarCatalogoD1Controller } from "../controllers/adminMigrarCatalogoD1Controller";
import { adminAlterCatalogoD1AddTiposController } from "../controllers/adminAlterCatalogoD1AddTiposController";
import { adminResetCatalogoD1Controller } from "../controllers/adminResetCatalogoD1Controller";
import { adminCriarTabelaMusicasController } from "../controllers/adminCriarTabelaMusicasController";
import { adminMigrarMusicasD1Controller } from "../controllers/adminMigrarMusicasD1Controller";
import { adminCriarTabelaComentariosMusicasController } from "../controllers/adminCriarTabelaComentariosMusicasController";
import { adminMigrarComentariosMusicasD1Controller } from "../controllers/adminMigrarComentariosMusicasD1Controller";
import { adminCriarTabelaComentariosAlbunsController } from "../controllers/adminCriarTabelaComentariosAlbunsController";
import { adminMigrarComentariosAlbunsD1Controller } from "../controllers/adminMigrarComentariosAlbunsD1Controller";
import {
  adminCriarTabelasVideosD1Controller,
  adminMigrarVideosD1Controller,
  adminMigrarComentariosVideosD1Controller,
  adminValidarVideosD1Controller,
  adminCompararLeituraVideosD1Controller,
  adminLeituraVideosD1Controller,
  adminCompararComentariosPorTopicoD1Controller,
  adminComentariosPorTopicoD1Controller,
  adminDiagForumRapidoVideosController,
  adminForumRapidoVideosController,
} from "../controllers/adminMigracaoVideosD1Controller";
import { buscaController } from "../controllers/buscaController";
import { adminDiagMusicasVersoesD1Controller } from "../controllers/adminDiagMusicasVersoesD1Controller";
import { adminMusicasChaveD1Controller } from "../controllers/adminMusicasChaveD1Controller";
import { adminTopicoComentariosMusicasController } from "../controllers/adminTopicoComentariosMusicasController";
import { adminCorrigirCodigosMusicasController } from "../controllers/adminCorrigirCodigosMusicasController";
import { adminReconciliarMusicasD1Controller } from "../controllers/adminReconciliarMusicasD1Controller";
import { adminEspelhoAlbunsD1Controller } from "../controllers/adminEspelhoAlbunsD1Controller";
import {
  adminApagarTesteBotAlbumController,
  adminCompararAlbunsD1Controller,
  adminLeituraAlbunsD1Controller,
} from "../controllers/adminAlbunsD1Controller";
import { adminDiagComentariosVideosOrfaosController } from "../controllers/adminDiagComentariosVideosOrfaosController";
import { adminFixComentariosVideosOrfaosController } from "../controllers/adminFixComentariosVideosOrfaosController";
import { adminDiagOrfaosComentariosController } from "../controllers/adminDiagOrfaosComentariosController";
import { adminBackfillCodigoUnicoMusicasController } from "../controllers/adminBackfillCodigoUnicoMusicasController";
import { adminRecriarTabelasMusicasD1Controller } from "../controllers/adminRecriarTabelasMusicasD1Controller";
import { adminDiagContagemMusicasD1Controller } from "../controllers/adminDiagContagemMusicasD1Controller";
import { adminDiagFaixaPendenteController } from "../controllers/adminDiagFaixaPendenteController";
import { adminDiagMusicaPorTopicoController } from "../controllers/adminDiagMusicaPorTopicoController";
import { adminFixFaixaRaynaController } from "../controllers/adminFixFaixaRaynaController";
import { adminFixFaixaTedController } from "../controllers/adminFixFaixaTedController";
import { adminLimparComentariosTedController } from "../controllers/adminLimparComentariosTedController";
import { adminDiagComentariosTedController } from "../controllers/adminDiagComentariosTedController";
import { adminFixTopicIdComentariosTedController } from "../controllers/adminFixTopicIdComentariosTedController";
import { adminDiagVideoController } from "../controllers/adminDiagVideoController";
import { adminDiagVideoWesleyController } from "../controllers/adminDiagVideoWesleyController";
import { adminDiagRegistroController } from "../controllers/adminDiagRegistroController";
import { adminDiagLoreenaController } from "../controllers/adminDiagLoreenaController";
import { adminDiagFolliaController } from "../controllers/adminDiagFolliaController";
import { adminStopFolliaPresaveController } from "../controllers/adminStopFolliaPresaveController";
import { adminDiagFolliaFaixasController } from "../controllers/adminDiagFolliaFaixasController";
import { adminLimparFolliaDuplicadosController } from "../controllers/adminLimparFolliaDuplicadosController";
import { adminFixFolliaFaixasController } from "../controllers/adminFixFolliaFaixasController";
import { adminFixFolliaColunaLController } from "../controllers/adminFixFolliaColunaLController";
import { adminDiagMusicasCorruptasController } from "../controllers/adminDiagMusicasCorruptasController";
import { adminLimparMusicasDeslocadasController } from "../controllers/adminLimparMusicasDeslocadasController";
import { adminRecuperarFolliaFaixasController } from "../controllers/adminRecuperarFolliaFaixasController";
import { adminFinalizarFolliaFaixasController } from "../controllers/adminFinalizarFolliaFaixasController";
import { adminVincularFaixasExistentesFolliaController } from "../controllers/adminVincularFaixasExistentesFolliaController";
import { adminDiagWeekOffController } from "../controllers/adminDiagWeekOffController";
import { adminDiagFolliaTopicosController } from "../controllers/adminDiagFolliaTopicosController";
import { adminFixFolliaD1SyncController } from "../controllers/adminFixFolliaD1SyncController";
import { adminDiagFolliaAlbumRawController } from "../controllers/adminDiagFolliaAlbumRawController";
import { adminFixFolliaAlbumTituloController } from "../controllers/adminFixFolliaAlbumTituloController";
import { adminDiagEdicaoChartsAlbunsHeaderController } from "../controllers/adminDiagEdicaoChartsAlbunsHeaderController";
import { adminFixFolliaPresaveColunaController } from "../controllers/adminFixFolliaPresaveColunaController";
import { adminDiagFolliaPresaveCampanhaController } from "../controllers/adminDiagFolliaPresaveCampanhaController";
import { adminDiagAlchimiaFaixaController } from "../controllers/adminDiagAlchimiaFaixaController";
import { adminFixAlchimiaTituloController } from "../controllers/adminFixAlchimiaTituloController";
import { adminVincularMvAlchimiaController } from "../controllers/adminVincularMvAlchimiaController";
import { adminDiagMusicVideosAlchimiaController } from "../controllers/adminDiagMusicVideosAlchimiaController";
import { adminFixDuplicataMvAlchimiaController } from "../controllers/adminFixDuplicataMvAlchimiaController";
import { adminDiagMidiaFantasmaAlchimiaController } from "../controllers/adminDiagMidiaFantasmaAlchimiaController";
import { adminGerarResultadosVmaController } from "../controllers/adminGerarResultadosVmaController";
import { adminDiagFotoUsuarioController } from "../controllers/adminDiagFotoUsuarioController";
import { adminDiagLancamentosFolliaController } from "../controllers/adminDiagLancamentosFolliaController";
import { adminDiagLancamentosGapController } from "../controllers/adminDiagLancamentosGapController";
import { adminDiagMatchFalhandoController } from "../controllers/adminDiagMatchFalhandoController";
import { adminDiagAlbumRecordFolliaController } from "../controllers/adminDiagAlbumRecordFolliaController";
import { adminDiagInfosActsHayleyController } from "../controllers/adminDiagInfosActsHayleyController";
import { adminFixInfosActsLinhaCorrompidaController } from "../controllers/adminFixInfosActsLinhaCorrompidaController";
import { adminMigrarFaixasPendentesController } from "../controllers/adminMigrarFaixasPendentesController";
import { adminBackfillInfosActsController } from "../controllers/adminBackfillInfosActsController";
import { adminDiagUltimosLogsController } from "../controllers/adminDiagUltimosLogsController";
import { adminDiagUltimasLinhasInfosActsController } from "../controllers/adminDiagUltimasLinhasInfosActsController";
import { adminFixColunaErradaInfosActsController } from "../controllers/adminFixColunaErradaInfosActsController";
import { adminDiagCabecalhoInfosActsController } from "../controllers/adminDiagCabecalhoInfosActsController";
import { adminDiagFotoArtistasAntigaController } from "../controllers/adminDiagFotoArtistasAntigaController";
import { adminDiagBuscarUsuarioController } from "../controllers/adminDiagBuscarUsuarioController";
import { adminDiagCompararMusicaD1Controller } from "../controllers/adminDiagCompararMusicaD1Controller";
import { adminFixBackfillMusicaD1Controller } from "../controllers/adminFixBackfillMusicaD1Controller";
import { adminDiagEdicaoChartsCodigoController } from "../controllers/adminDiagEdicaoChartsCodigoController";
import { adminDiagValTotalDistribuicaoController } from "../controllers/adminDiagValTotalDistribuicaoController";
import { adminFixHeHayleyPendenteController } from "../controllers/adminFixHeHayleyPendenteController";
import { adminFixVarreduraPendentesD1Controller } from "../controllers/adminFixVarreduraPendentesD1Controller";
import { adminDiagChartSheetRowController } from "../controllers/adminDiagChartSheetRowController";
import { adminDiagUsuarioArtistaController } from "../controllers/adminDiagUsuarioArtistaController";
import { adminDiagFormulaPaisController } from "../controllers/adminDiagFormulaPaisController";
import { adminFixFormulaPaisLocaleController } from "../controllers/adminFixFormulaPaisLocaleController";
import { adminRestoreFormulaPaisController } from "../controllers/adminRestoreFormulaPaisController";
import { adminDiagTamanhoAbasFonteController } from "../controllers/adminDiagTamanhoAbasFonteController";
import { adminDiagCodigoAlbumController } from "../controllers/adminDiagCodigoAlbumController";
import { adminDiagPresaveDuplicadoController } from "../controllers/adminDiagPresaveDuplicadoController";
import { adminDiagPresaveCampanhaArtistaController } from "../controllers/adminDiagPresaveCampanhaArtistaController";
import { adminFixPresaveSamanthaJessicaController } from "../controllers/adminFixPresaveSamanthaJessicaController";
import { adminPararPresaveDuplicadoController } from "../controllers/adminPararPresaveDuplicadoController";
import { adminLimparDuplicadosDerbyController } from "../controllers/adminLimparDuplicadosDerbyController";
import { adminLimparFaixasDuplicadasDerbyController } from "../controllers/adminLimparFaixasDuplicadasDerbyController";
import { adminDumpExtraAlbunsController } from "../controllers/adminDumpExtraAlbunsController";
import { adminLimparRestanteDerbyController } from "../controllers/adminLimparRestanteDerbyController";
import { adminDiagFaixasPresaveDerbyController } from "../controllers/adminDiagFaixasPresaveDerbyController";
import { adminRecriarFaixasFaltandoDerbyController } from "../controllers/adminRecriarFaixasFaltandoDerbyController";
import { adminLimparShopErradoDerbyController } from "../controllers/adminLimparShopErradoDerbyController";
import { adminDiagComentarioSumidoController } from "../controllers/adminDiagComentarioSumidoController";
import { adminFixFeatsDerbyController } from "../controllers/adminFixFeatsDerbyController";
import { adminDiagLogsNosotrosController } from "../controllers/adminDiagLogsNosotrosController";
import { adminDiagNobodysWifeController } from "../controllers/adminDiagNobodysWifeController";
import { adminFixNobodysWifeController } from "../controllers/adminFixNobodysWifeController";
import { adminDiagComentarioSumidoGenericoController } from "../controllers/adminDiagComentarioSumidoGenericoController";
import { adminDiagCodigoDuplicadoController } from "../controllers/adminDiagCodigoDuplicadoController";
import { adminDiagTopicIdController } from "../controllers/adminDiagTopicIdController";
import { adminDiagComentarioPorTopicoController } from "../controllers/adminDiagComentarioPorTopicoController";
import { adminBuscarLogsController } from "../controllers/adminBuscarLogsController";
import { adminFixStampOnItController } from "../controllers/adminFixStampOnItController";
import { adminFixItsOverMusicasController } from "../controllers/adminFixItsOverMusicasController";
import { adminFixPrefixoETituloChartController } from "../controllers/adminFixPrefixoETituloChartController";
import { adminFixCapaStampOnItController } from "../controllers/adminFixCapaStampOnItController";
import { adminDiagVarreduraChartCapasController } from "../controllers/adminDiagVarreduraChartCapasController";
import { adminFixVarreduraChartCapasController } from "../controllers/adminFixVarreduraChartCapasController";
import { adminFixColisaoEmp663Controller } from "../controllers/adminFixColisaoEmp663Controller";
import { adminFixRegistroChrisController } from "../controllers/adminFixRegistroChrisController";
import { adminFixRegistroChrisFolliaController } from "../controllers/adminFixRegistroChrisFolliaController";
import { adminDiagComentariosChrisController } from "../controllers/adminDiagComentariosChrisController";
import { adminDiagOrfaosHojeController } from "../controllers/adminDiagOrfaosHojeController";
import { adminDiagMusicaD1PorCodigoController } from "../controllers/adminDiagMusicaD1PorCodigoController";
import {
  adminDiagReconciliacaoGapsController,
  adminDiagAuditoriaColunasMusicasController,
  adminDiagAuditoriaColunasVideosController,
} from "../controllers/adminDiagReconciliacaoGapsController";
import { adminDiagIdsDuplicadosD1Controller } from "../controllers/adminDiagIdsDuplicadosD1Controller";
import { adminFixSocialPostsShift3Controller } from "../controllers/adminFixSocialPostsShift3Controller";
import { adminFixFuoriRottaTopicoController } from "../controllers/adminFixFuoriRottaTopicoController";
import {
  getMarketProdutosController,
  getMarketRegrasController,
  postMarketComprarController,
} from "../controllers/marketController";
import {
  diagnosticoMarketItensController,
  diagnosticoUsuariosController,
  fixAniversarioFormatoController,
} from "../controllers/marketController";
import {
  getLeilaoAtualController,
  postLeilaoLanceController,
} from "../controllers/leilaoController";
import {
  criarCampanhaPreSaveController,
  getMinhasCampanhasPreSaveController,
  getCampanhaPreSaveController,
  getContadorPublicoPreSaveController,
  getCampanhasAtivasParaBannerController,
  getLeaderboardPreSaveController,
  completarMissaoPreSaveController,
  cancelarCampanhaPreSaveController,
  getDiagnosticoTetoPreSaveController,
  recalcularTetoPreSaveController,
  vincularFaixaExistentePreSaveController,
  compensarMaximoRetroativoPreSaveController,
  auditoriaLancamentosPreSavecontroller,
  editarFaixaPreSavecontroller,
} from "../controllers/preSaveController";
import {
  getBannersAtivosController,
  getBannerOpcoesController,
  postComprarBannerController,
  postCliqueBannerController,
  getMeusBannersController,
  postDeletarBannerController,
} from "../controllers/bannerController";
import {
  getSocialPostsController,
  createSocialPostController,
  corrigirDesalinhamentoSocialPosts,
  limparLinhasOrfasSocialPosts,
  dumpTailPostsController,
  curtirSocialPostController,
  repostarSocialPostController,
  seguirSocialController,
  seguindoSocialController,
  getSocialPerfilController,
  getSocialPerfilAtividadeController,
  getSocialComentariosController,
  comentarSocialPostController,
  editSocialCommentController,
  editSocialPostController,
  deleteSocialPostController,
  getSocialPerfisController,
  saveSocialPerfilController,
  getSocialNewsController,
  saveSocialNewsController,
  editSocialNewsController,
  deleteSocialNewsController,
  getSocialBannersController,
  saveSocialBannerController,
  deleteSocialBannerController,
} from "../controllers/socialController";
import {
  getPlaylistsController,
  getPlaylistByIdController,
  savePlaylistController,
  deletePlaylistController,
  getPlaylistsCatalogoController,
  getSalvosController,
  saveSalvoController,
  removeSalvoController,
  criarAlbumAntigoController,
  editarAlbumAntigoController,
  deletarAlbumAntigoController,
  getAlbunsAntigosController,
  migrarAlbunsLegadosController,
  diagnosticoDuplicatasLegadosController,
  mesclarAlbunsDuplicadosController,
  diagnosticoAlbumLegadoController,
  dumpLinhasController,
  fixDutchessLesLumieresController,
  corrigirAlbumRaynaAfterpartyController,
  corrigirAlbumFolliaPreSaveController,
  mesclarTopicosMusicaController,
  apagarFaixaDuplicadaLegadoController,
  repararDatasLegadosController,
  debugLinhaEdicaoChartsController,
  getAlbumAntigoByIdController,
} from "../controllers/playlistsController";
import {
  getLocaisTurneController,
  simularTurneController,
  getTurnesController,
  getTurneDetalheController,
  criarTurneController,
  comprarTurneSimplesController,
  realizarAcaoDiaController,
  editarAcaoDiaController,
  editarTourInfoController,
  getComentariosTurneController,
  comentarTurneController,
  getMissoesController,
  getFeedGlobalController,
  getProximasGlobaisController,
} from "../controllers/tourController";
import { getProjetosController } from "../controllers/projetosController";
import { handleMediaRoutes } from "./mediaRoutes";
import {
  comCabecalhoCusto,
  comMedidor,
  medicaoCustoLigada,
  talvezAtualizarMedicaoCusto,
} from "../services/medidorCusto";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range, x-telegram-id",
};

/**
 * Porta de entrada de `/api/*`. Só embrulha o despacho no medidor de custo da
 * fase D (plano 2026-12-08, Task 1 Step 2): com a chave `medicaoCusto.enabled`
 * ligada no KV `home-config`, cada resposta leva `x-custo:
 * sheets=<n>;d1=<n>;ms=<n>`, que é de onde saem os números de antes e depois
 * de cada correção.
 *
 * Desligada (o padrão), este embrulho não custa nada: nenhum `await`, nenhuma
 * leitura de KV na ida do pedido (ver `talvezAtualizarMedicaoCusto`), nenhum
 * envelope no banco do D1 e nenhum cabeçalho a mais.
 */
export async function handleEmpireApiRoutes(
  request: Request,
  ctx?: { waitUntil: (promise: Promise<unknown>) => void },
): Promise<Response | null> {
  talvezAtualizarMedicaoCusto();
  if (!medicaoCustoLigada()) return despacharApi(request, ctx);
  return comMedidor(async (custo) => {
    const resposta = await despacharApi(request, ctx);
    return resposta ? comCabecalhoCusto(resposta, custo) : null;
  });
}

async function despacharApi(
  request: Request,
  ctx?: { waitUntil: (promise: Promise<unknown>) => void },
): Promise<Response | null> {
  const mediaResponse = await handleMediaRoutes(request);
  if (mediaResponse) {
    return mediaResponse;
  }

  const url = new URL(request.url);

  // Match /api/editar ou /api/editar/:tipo/:id
  const isEditarPath = url.pathname === "/api/editar" || url.pathname.startsWith("/api/editar/");
  // Match /api/empire-play/forum ou /api/empire-play/forum/:tipo/:topicId
  const isEmpirePlayForumPath = url.pathname.startsWith("/api/empire-play/forum");
  // Match qualquer /api/empire-play/*
  const isEmpirePlayPath = url.pathname.startsWith("/api/empire-play/");
  // Match /api/playlists ou /api/playlists/:id
  const isPlaylistsPath =
    url.pathname === "/api/playlists" || url.pathname.startsWith("/api/playlists/");
  // Match /api/salvos ou /api/salvos/:acao
  const isSalvosPath = url.pathname === "/api/salvos" || url.pathname.startsWith("/api/salvos/");
  // Match /api/albuns-antigos ou /api/albuns-antigos/:id
  const isAlbunsAntigosPath =
    url.pathname === "/api/albuns-antigos" || url.pathname.startsWith("/api/albuns-antigos/");
  // Match qualquer /api/presave/* (Gestão Pre save) — BUG REAL encontrado:
  // nenhuma dessas rotas estava em `supportedPaths` nem em nenhum dos
  // prefixos abaixo, então TODO request pra /api/presave/* caía no
  // `return null` logo abaixo antes de chegar no if/else-if que trata cada
  // rota (criar campanha, completar missão, contador público, banner da
  // Home, leaderboard) — a feature inteira ficava inacessível por fetch,
  // silenciosamente (cada chamada do front engolia o erro com .catch(() =>
  // [])), nunca dando erro visível. Foi isso que fazia o banner da Home
  // nunca aparecer, mesmo com o componente certo montado.
  const isPresavePath = url.pathname.startsWith("/api/presave/");
  // Admin do catálogo "D1 primeiro" (status/carregar/desligar/verificar).
  const isAdminD1PrimeiroPath = url.pathname.startsWith("/api/admin/d1primeiro/");

  const supportedPaths = new Set([
    "/api/charts",
    "/api/charts/ingest",
    "/api/musica-foco",
    "/api/musica-foco/paises",
    "/api/charts/admin/debug-realtime-covers",
    "/api/acervo/revistas",
    "/api/acervo/entrevistas",
    "/api/acervo/metacritic",
    "/api/acervo/metacritic/atualizar",
    "/api/acervo/pitchfork",
    "/api/acervo/pitchfork/comentarios",
    "/api/acervo/pitchfork/curtir",
    "/api/acervo/pitchfork/meses",
    "/api/acervo/pitchfork/arquivo",
    "/api/auth/login",
    "/api/auth/admin-impersonar",
    "/api/auth/heartbeat",
    "/api/auth/perfil",
    "/api/auth/trocar-senha",
    "/api/auth/admin/usuarios",
    "/api/auth/admin/acao",
    "/api/artistas/meus-nomes",
    "/api/artistas/disponiveis",
    "/api/artistas/listar-todos",
    "/api/artistas/perfil",
    "/api/artistas/generos",
    "/api/admin/artistas/importar",
    "/api/admin/artistas/atualizar-da-planilha",
    "/api/busca",
    "/api/artistas/calcular-fortuna-charts",
    "/api/prestigio/corrigir-assistir-tv-duplicado",
    "/api/prestigio/restaurar",
    "/api/prestigio/corrigir-reprocessamento-tv",
    "/api/registro/corrigir-reprocessamento-tv",
    "/api/social/corrigir-desalinhamento-posts",
    "/api/social/limpar-linhas-orfas",
    "/api/social/admin/dump-tail-posts",
    "/api/forum/rechavear-comentarios",
    "/api/registro/reconstruir",
    "/api/registro/reconciliar-aditivo",
    "/api/tv/programas",
    "/api/tv/presenca",
    "/api/tv/processar-participacao",
    "/api/tv/evento-transmissao",
    "/api/tv/evento-admin",
    "/api/admin/notificacoes-d1/migrar",
    "/api/admin/notificacoes-d1/ligar",
    "/api/admin/notificacoes-d1/desligar",
    "/api/admin/notificacoes-d1/status",
    "/api/admin/social-d1/migrar",
    "/api/admin/social-d1/ligar",
    "/api/admin/social-d1/desligar",
    "/api/admin/social-d1/status",
    "/api/admin/social-d1/contadores",
    "/api/admin/social-pesos",
    "/api/uso",
    "/api/uso/resumo",
    "/api/admin/registro-album-faixas",
    "/api/beta/estado",
    "/api/beta/escolha",
    "/api/beta/boas-vindas",
    "/api/beta/reporte",
    "/api/beta/reportes",
    "/api/beta/reporte/status",
    "/api/beta/config",
    "/api/tv/kick-hls",
    "/api/tv/red-carpet",
    "/api/tv/red-carpet/curtir",
    "/api/tv/reacoes/tirar",
    "/api/tv/chat/denunciar",
    "/api/tv/chat/enviar",
    "/api/tv/lembretes",
    "/api/tv/red-carpet/ranking",
    "/api/tv/red-carpet/galeria",
    "/api/tv/red-carpet/deletar",
    "/api/tv/enquete",
    "/api/tv/enquetes",
    "/api/tv/enquetes/votar",
    "/api/tv/enquetes/encerrar",
    "/api/tv/enquetes/votantes",
    "/api/tv/enquete/responder",
    "/api/artistas/vincular",
    "/api/artistas/criar",
    "/api/artistas/infos",
    "/api/artistas/foto",
    "/api/artistas/biografia",
    "/api/artistas/capa",
    "/api/artistas/rescisao",
    "/api/user/me",
    "/api/user/nivel",
    "/api/top-playlists",
    "/api/lancamentos",
    "/api/musicas",
    "/api/music-videos",
    "/api/videos",
    "/api/albuns",
    "/api/forum/comment",
    "/api/forum/comments",
    "/api/forum/comment-reaction",
    "/api/forum/atividade-recente",
    "/api/forum/comment-edit",
    "/api/forum/meus-comentarios",
    "/api/forum/resumo",
    "/api/biblioteca",
    "/api/biblioteca/salvar",
    "/api/biblioteca/remover",
    "/api/notificacoes",
    "/api/notificacoes/marcar-lidas",
    "/api/notificacoes/marcar-lida",
    "/api/notificacoes/preferencias",
    "/api/notificacoes/admin/diag",
    "/api/notificacoes/admin/backfill-forum",
    "/api/notificacoes/push/inscrever",
    "/api/notificacoes/push/desinscrever",
    "/api/gestao/musica",
    "/api/gestao/video",
    "/api/gestao/video-empire-tv-pendente",
    "/api/gestao/admin/empire-tv-pendentes",
    "/api/gestao/admin/empire-tv-publicar",
    "/api/gestao/album",
    "/api/gestao/album/substituir",
    "/api/gestao/album-faixas",
    "/api/gestao/album-faixas/reordenar",
    "/api/gestao/faixa-letra",
    "/api/gestao/faixa-letra-sincronizada",
    "/api/gestao/musicas-em-chart",
    "/api/gestao/albuns-em-chart",
    "/api/gestao/faixas-sem-album",
    "/api/gestao/faixas-pendentes",
    "/api/gestao/faixa/publicar",
    "/api/gestao/meus-albuns",
    "/api/gestao/upload",
    "/api/gestao/video-upload-sessao",
    "/api/gestao/video-upload-descartar",
    "/api/admin/fila-backup/despachar",
    "/api/gestao/extra",
    "/api/editar",
    "/api/empire-play/home",
    "/api/empire-play/playlists",
    "/api/empire-play/user",
    "/api/empire-play/musicas",
    "/api/empire-play/music-videos",
    "/api/empire-play/videos",
    "/api/empire-play/albuns",
    "/api/empire-play/lancamentos-recentes",
    "/api/empire-play/report-video-issue",
    "/api/empire-play/report-wrong-content",
    "/api/social/posts",
    "/api/social/curtir",
    "/api/social/repostar",
    "/api/social/seguir",
    "/api/social/seguindo",
    "/api/social/perfil",
    "/api/social/perfil/atividade",
    "/api/social/comentarios",
    "/api/social/comentar",
    "/api/social/comentario/editar",
    "/api/ponto",
    "/api/ponto/salvar",
    "/api/ponto/distribuir-aleatorio",
    "/api/ponto/limpar",
    "/api/ponto/valores",
    "/api/ponto/playlists",
    "/api/ponto/playlists/iniciar",
    "/api/ponto/playlists/investir",
    "/api/ponto/playlists/limpar",
    "/api/social/posts/editar",
    "/api/social/posts/deletar",
    "/api/social/perfis",
    "/api/social/news",
    "/api/social/news/editar",
    "/api/social/news/deletar",
    "/api/social/banners",
    "/api/social/banners/deletar",
    "/api/empire-tv/gifs",
    "/api/empire-tv/gifs/usar",
    "/api/turnes/locais",
    "/api/turnes/simular",
    "/api/turnes",
    "/api/projetos",
    "/api/turnes/detalhe",
    "/api/turnes/criar",
    "/api/turnes/comprar-simples",
    "/api/turnes/acao",
    "/api/turnes/acao/editar",
    "/api/turnes/editar",
    "/api/turnes/comentarios",
    "/api/turnes/comentar",
    "/api/turnes/missoes",
    "/api/turnes/proximas-globais",
    "/api/turnes/feed",
    "/api/premiacoes/awards",
    "/api/premiacoes/categorias",
    "/api/premiacoes/preencher",
    "/api/premiacoes/indicar/awards",
    "/api/premiacoes/indicar/categorias",
    "/api/premiacoes/indicar/candidatos",
    "/api/premiacoes/indicar/minhas",
    "/api/premiacoes/indicar/criar",
    "/api/premiacoes/indicar/remover",
    "/api/premiacoes/indicar/popup-status",
    "/api/premiacoes/indicar/popup-dismiss",
    "/api/premiacoes/indicar/admin/popup-reset",
    "/api/premiacoes/indicar/admin/popup-limpar-tudo",
    "/api/premiacoes/indicar/admin/dump",
    "/api/premiacoes/votacao/awards",
    "/api/premiacoes/votacao/categorias",
    "/api/premiacoes/votacao/indicados",
    "/api/premiacoes/votacao/nota",
    "/api/premiacoes/votacao/voto",
    "/api/premiacoes/votacao/termo-status",
    "/api/premiacoes/votacao/termo-aceitar",
    "/api/premiacoes/votacao/popup-status",
    "/api/premiacoes/votacao/popup-dismiss",
    "/api/premiacoes/votacao/admin/popup-reset",
    "/api/festivais/inscricao",
    "/api/festivais/popup-status",
    "/api/festivais/popup-dismiss",
    "/api/premiacoes/performance/status",
    "/api/premiacoes/performance/responder",
    "/api/premiacoes/performance/pendentes",
    "/api/premiacoes/performance/enviar",
    "/api/awards",
    "/api/awards/detalhe",
    "/api/awards/artista",
    "/api/awards/todos",
    "/api/premiacoes/admin/fill-grammy-2026",
    "/api/musicas/admin/fix-boulangerie-audio",
    "/api/gestao/admin/diagnostico-musica",
    "/api/gestao/admin/dump-linhas-musicas",
    "/api/gestao/admin/reparar-musicas-sem-codigo",
    "/api/gestao/admin/diag-faixas-samantha",
    "/api/gestao/admin/relancar-faixas-faltantes-presave",
    "/api/gestao/admin/fix-duplicata-its-over",
    "/api/gestao/admin/diag-edicao-charts-its-over",
    "/api/gestao/admin/fix-codigos-faltantes-samantha",
    "/api/gestao/admin/diag-justino-albuns",
    "/api/gestao/admin/testar-festival-inscricao",
    "/api/gestao/admin/dump-linhas-albuns",
    "/api/gestao/admin/diag-match-albuns",
    "/api/gestao/admin/diag-album-amanda-brokne",
    "/api/gestao/admin/fix-album-amanda-brokne",
    "/api/gestao/admin/fix-presave-bonus-samantha",
    "/api/gestao/admin/backfill-tracklist-amanda-brokne",
    "/api/gestao/admin/merge-albuns-amanda-brokne",
    "/api/gestao/admin/reverter-faixas-marco",
    "/api/gestao/admin/backfill-vinculo-video",
    "/api/gestao/admin/fix-vernissage-edicao-charts",
    "/api/ponto/playlists/admin/fix-duplicata-samantha-cooper",
    "/api/market/produtos",
    "/api/market/regras",
    "/api/market/comprar",
    "/api/market/leilao",
    "/api/market/leilao/lance",
    "/api/market/admin/diagnostico-itens",
    "/api/market/admin/diagnostico-banner-max-gorghan",
    "/api/turnes/admin/diagnostico-artista",
    "/api/artistas/admin/diagnostico-infos-acts",
    "/api/social/admin/fix-posts-shift3",
    "/api/market/admin/diagnostico-usuarios",
    "/api/market/admin/fix-aniversario-formato",
    "/api/market/banners/ativos",
    "/api/market/banners/opcoes",
    "/api/market/banners/comprar",
    "/api/market/banners/clique",
    "/api/market/banners/meus",
    "/api/market/banners/deletar",
  ]);

  if (
    !supportedPaths.has(url.pathname) &&
    !isEditarPath &&
    !isEmpirePlayPath &&
    !isPlaylistsPath &&
    !isSalvosPath &&
    !isAlbunsAntigosPath &&
    !isPresavePath &&
    !isAdminD1PrimeiroPath
  ) {
    return null;
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // Jogador bloqueado/deslogado pelo admin: recusa a chamada e o app desloga
  // (ver acessoRevogadoService.ts). Só KV com cache — nunca lê a planilha.
  const bloqueio = await barrarSeBloqueado(request, url.pathname);
  if (bloqueio) {
    const headers = new Headers(bloqueio.headers);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v as string));
    return new Response(bloqueio.body, { status: bloqueio.status, headers });
  }

  let response: Response;

  if (isEmpirePlayForumPath) {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/empire-play/forum." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getEmpirePlayForumTopicController(request);
  } else if (url.pathname === "/api/empire-play/home") {
    response = await getEmpirePlayHomeController();
  } else if (url.pathname === "/api/empire-play/playlists") {
    response = await getPlaylistsEmpirePlayController(request);
  } else if (url.pathname === "/api/empire-play/user") {
    response = await getEmpirePlayUserController(request);
  } else if (url.pathname === "/api/empire-play/musicas") {
    response = await getEmpirePlayMusicasController(request);
  } else if (
    url.pathname === "/api/empire-play/videos" ||
    url.pathname === "/api/empire-play/music-videos"
  ) {
    // Vídeos e Music Videos foram consolidados num catálogo único
    // ("Music Videos" na planilha) — os dois paths respondem com os mesmos
    // dados, filtráveis por tag ("Tipo de vídeo") no frontend.
    response = await getEmpirePlayVideosController(request);
  } else if (url.pathname === "/api/empire-play/albuns") {
    response = await getEmpirePlayAlbunsController();
  } else if (url.pathname === "/api/empire-play/lancamentos-recentes") {
    response = await getEmpirePlayLancamentosRecentesController();
  } else if (url.pathname === "/api/empire-play/report-video-issue") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/empire-play/report-video-issue.",
        }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await reportVideoIssueController(request);
  } else if (url.pathname === "/api/empire-play/report-wrong-content") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/empire-play/report-wrong-content.",
        }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await reportWrongContentController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-orphan-comments") {
    response = await adminFixOrphanCommentsController();
  } else if (url.pathname === "/api/empire-play/admin/fix-album-artist") {
    response = await adminFixAlbumArtistController();
  } else if (url.pathname === "/api/empire-play/admin/fix-legacy-video-titles") {
    response = await adminFixLegacyVideoTitlesController();
  } else if (url.pathname === "/api/empire-play/admin/marcar-pendente") {
    // Aceita GET além de POST (ver readParamsBodyOrQuery em
    // adminForumActionsController.ts) de propósito — precisa ser
    // diagnosticável via admin-call.yml, que só faz GET, sem depender do
    // navegador/sessão do admin pra investigar um erro em produção.
    if (request.method !== "POST" && request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET ou POST para /api/empire-play/admin/marcar-pendente." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await marcarPendenteController(request);
  } else if (url.pathname === "/api/empire-play/admin/excluir-topico") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/empire-play/admin/excluir-topico." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await excluirTopicoController(request);
  } else if (url.pathname === "/api/empire-play/admin/restaurar-topico-excluido") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/empire-play/admin/restaurar-topico-excluido.",
        }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await restaurarTopicoExcluidoController(request);
  } else if (isEditarPath) {
    if (request.method === "GET") {
      response = await getReleasesForEditController(request);
    } else if (request.method === "PUT" || request.method === "POST") {
      response = await updateReleaseController(request);
    } else {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET, PUT ou POST para /api/editar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
  } else if (url.pathname === "/api/gestao/extra") {
    if (request.method === "GET") {
      response = await getExtraMaterialController(request);
    } else if (request.method === "POST") {
      response = await saveExtraMaterialController(request);
    } else {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET ou POST para /api/gestao/extra." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
  } else if (url.pathname === "/api/gestao/musica") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/musica." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await createSongController(request);
  } else if (url.pathname === "/api/gestao/video") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/video." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await createVideoController(request);
  } else if (url.pathname === "/api/gestao/video-empire-tv-pendente") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/video-empire-tv-pendente." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await criarVideoPendenteEmpireTvController(request);
  } else if (url.pathname.startsWith("/api/admin/d1primeiro/")) {
    const { adminD1PrimeiroController } = await import("../controllers/adminD1PrimeiroController");
    response = await adminD1PrimeiroController(request, url.pathname.split("/").pop() || "");
  } else if (url.pathname.startsWith("/api/admin/notificacoes-d1/")) {
    // Fase D, Task 2: carga da aba `Notificacoes` no D1 e virada da leitura do
    // sino. Rota com dono — gate de admin explícito aqui, como a fila de backup.
    if (!(await requestProvesAdmin(request))) {
      return new Response(JSON.stringify({ success: false, error: "Acesso restrito ao admin." }), {
        status: 403,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const acao = url.pathname.split("/").pop() || "";
    if (acao !== "status" && request.method !== "POST") {
      return new Response(JSON.stringify({ success: false, error: "Use POST." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const { adminMigrarNotificacoesD1Controller } = await import(
      "../controllers/adminMigrarNotificacoesD1Controller"
    );
    response = await adminMigrarNotificacoesD1Controller(request, acao);
  } else if (url.pathname.startsWith("/api/admin/social-d1/")) {
    // Fase 4, Task 2: carga das abas do Social no D1 e virada da leitura. Rota com dono — gate de admin explícito aqui, como a fila de backup.
    if (!(await requestProvesAdmin(request))) {
      return new Response(JSON.stringify({ success: false, error: "Acesso restrito ao admin." }), {
        status: 403,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const acao = url.pathname.split("/").pop() || "";
    if (acao !== "status" && request.method !== "POST") {
      return new Response(JSON.stringify({ success: false, error: "Use POST." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const { adminMigrarSocialD1Controller } = await import(
      "../controllers/adminMigrarSocialD1Controller"
    );
    response = await adminMigrarSocialD1Controller(request, acao);
  } else if (url.pathname === "/api/admin/social-pesos") {
    // Fase 4, Task 6: pesos dos seguidores calculados. Só admin, com a mesma prova das rotas do social-d1.
    if (!(await requestProvesAdmin(request))) {
      return new Response(JSON.stringify({ success: false, error: "Acesso restrito ao admin." }), {
        status: 403,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const { adminSocialPesosController } = await import("../controllers/adminSocialPesosController");
    response = await adminSocialPesosController(request);
  } else if (url.pathname === "/api/admin/fila-backup/despachar") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ success: false, error: "Use POST." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    if (!(await requestProvesAdmin(request))) {
      return new Response(JSON.stringify({ success: false, error: "Acesso restrito ao admin." }), {
        status: 403,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const { despacharFila } = await import("../services/despachanteFilaBackup");
    response = new Response(JSON.stringify({ success: true, data: await despacharFila() }), {
      headers: { "Content-Type": "application/json" },
    });
  } else if (url.pathname === "/api/gestao/admin/empire-tv-pendentes") {
    response = await getEmpireTvPendentesController(request);
  } else if (url.pathname === "/api/gestao/admin/empire-tv-publicar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/admin/empire-tv-publicar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await publicarVideoEmpireTvController(request);
  } else if (url.pathname === "/api/gestao/album") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/album." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await createAlbumController(request);
  } else if (url.pathname === "/api/gestao/album/substituir") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/album/substituir." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await substituirAlbumController(request);
  } else if (url.pathname === "/api/gestao/album-faixas/reordenar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/gestao/album-faixas/reordenar.",
        }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await reordenarAlbumFaixasController(request);
  } else if (url.pathname === "/api/gestao/faixa-letra") {
    if (request.method !== "POST" && request.method !== "PUT") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST ou PUT para /api/gestao/faixa-letra." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await updateFaixaLetraController(request);
  } else if (url.pathname === "/api/gestao/faixa-letra-sincronizada") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/gestao/faixa-letra-sincronizada.",
        }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await updateFaixaLetraSincronizadaController(request);
  } else if (url.pathname === "/api/presave/criar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/presave/criar." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await criarCampanhaPreSaveController(request);
  } else if (url.pathname === "/api/presave/completar-missao") {
    // dryRun=1 é a única exceção que aceita GET (sem corpo) — admin-call.yml
    // só faz GET, usado só pra investigar qual checagem barraria um jogador
    // real sem arriscar completar a missão dele sem querer (ver
    // completarMissaoPreSaveController, nunca persiste nada em dryRun).
    if (request.method !== "POST" && url.searchParams.get("dryRun") !== "1") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/presave/completar-missao." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await completarMissaoPreSaveController(request);
  } else if (url.pathname === "/api/presave/cancelar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/presave/cancelar." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await cancelarCampanhaPreSaveController(request);
  } else if (url.pathname === "/api/presave/minhas-campanhas") {
    response = await getMinhasCampanhasPreSaveController(request);
  } else if (url.pathname === "/api/presave/campanha") {
    response = await getCampanhaPreSaveController(request);
  } else if (url.pathname === "/api/presave/contador-publico") {
    response = await getContadorPublicoPreSaveController(request);
  } else if (url.pathname === "/api/presave/banners-ativos") {
    response = await getCampanhasAtivasParaBannerController();
  } else if (url.pathname === "/api/presave/leaderboard") {
    response = await getLeaderboardPreSaveController(request);
  } else if (url.pathname === "/api/presave/diagnostico") {
    response = await getDiagnosticoTetoPreSaveController(request);
  } else if (url.pathname === "/api/presave/recalcular-teto") {
    // Aceita GET (lê de querystring) OU POST (lê do corpo) de propósito —
    // o workflow admin-call.yml, único jeito de rodar isso em produção
    // sem acesso de rede direto ao domínio do Worker, só faz GET sem
    // corpo. Ver readParamsBodyOrQuery em preSaveController.ts.
    response = await recalcularTetoPreSaveController(request);
  } else if (url.pathname === "/api/presave/admin/lancamento") {
    // Estado do lançamento em passos (só leitura) — ver presaveLancamento/motor.ts.
    const { adminPresaveLancamentoController } = await import("../controllers/adminPresaveLancamentoController");
    response = await adminPresaveLancamentoController(request);
  } else if (url.pathname === "/api/presave/editar-faixa") {
    response = await editarFaixaPreSavecontroller(request);
  } else if (url.pathname === "/api/presave/vincular-faixa-existente") {
    // Mesmo motivo do endpoint acima — aceita GET (querystring) ou POST.
    response = await vincularFaixaExistentePreSaveController(request);
  } else if (url.pathname === "/api/presave/compensar-maximo-retroativo") {
    // Mesmo motivo dos dois endpoints acima — aceita GET (querystring) ou POST.
    response = await compensarMaximoRetroativoPreSaveController(request);
  } else if (url.pathname === "/api/presave/auditoria-lancamentos") {
    // GET, só leitura — lista todas as campanhas com status/data, marcando
    // suspeita de lançamento antes da hora ou data em formato inválido.
    response = await auditoriaLancamentosPreSavecontroller();
  } else if (url.pathname === "/api/gestao/faixa/publicar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/faixa/publicar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await publicarFaixaPendenteController(request);
  } else if (url.pathname === "/api/gestao/video-upload-sessao" || url.pathname === "/api/gestao/video-upload-descartar") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ success: false, error: "Use POST." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    const { criarSessaoUploadVideoController, descartarUploadVideoController } = await import(
      "../controllers/videoUploadSessaoController"
    );
    response =
      url.pathname === "/api/gestao/video-upload-sessao"
        ? await criarSessaoUploadVideoController(request)
        : await descartarUploadVideoController(request);
  } else if (url.pathname === "/api/gestao/upload") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/gestao/upload." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await uploadDriveController(request);
  } else if (url.pathname === "/api/acervo/revistas") {
    response =
      request.method === "GET"
        ? await getAcervoRevistasController()
        : request.method === "POST"
          ? await createAcervoRevistaController(request)
          : request.method === "PUT"
            ? await updateAcervoRevistaController(request)
            : new Response(
                JSON.stringify({
                  success: false,
                  error: "Use GET, POST ou PUT para /api/acervo/revistas.",
                }),
                { status: 405, headers: { "Content-Type": "application/json" } },
              );
  } else if (url.pathname === "/api/acervo/entrevistas") {
    response =
      request.method === "GET"
        ? await getAcervoEntrevistasController()
        : request.method === "POST"
          ? await createAcervoEntrevistaController(request)
          : new Response(
              JSON.stringify({
                success: false,
                error: "Use GET ou POST para /api/acervo/entrevistas.",
              }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/acervo/metacritic/atualizar") {
    // Aceita GET também (além do POST) só pra dar pra colar a URL direto no
    // navegador e diagnosticar na hora (mostra quantos itens achou) sem
    // precisar de Postman/curl — mesma filosofia de /api/debug/error-log.
    response = await forcarAtualizacaoMetacriticController();
  } else if (url.pathname === "/api/registro/reconstruir") {
    // Reconstrução completa de REGISTRO a partir da quarta-feira 00:00
    // (horário de Brasília) — ver reconciliacaoRegistroController.ts pro
    // porquê (a limpeza por diferença tinha bug e apagou linha legítima).
    // DRY-RUN por padrão (só mostra o que faria); só executa de verdade
    // com ?confirmar=1 na URL — depois do incidente anterior, precisa de
    // confirmação explícita em duas etapas antes de mexer em produção.
    const confirmar = url.searchParams.get("confirmar") === "1";
    const resultadoReconstrucao = await reconstruirRegistroDesdeCorte(confirmar);
    response = new Response(JSON.stringify({ success: true, data: resultadoReconstrucao }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } else if (url.pathname === "/api/registro/reconciliar-aditivo") {
    // Preenche só a DIFERENÇA entre comentários reais e linhas já em
    // REGISTRO (jamais apaga/toca em linha existente) — ver
    // reconciliacaoRegistroController.ts/reconciliarTudoAditivo. DRY-RUN
    // por padrão; só grava com ?confirmar=1.
    const confirmarAditivo = url.searchParams.get("confirmar") === "1";
    const artistasParam = url.searchParams.get("artistas") || "";
    const filtrarArtistasParam = artistasParam
      ? artistasParam.split(",").map((a) => a.trim()).filter(Boolean)
      : undefined;
    const filtrarJogadorParam = url.searchParams.get("jogador") || undefined;
    const resultadoAditivo = await reconciliarTudoAditivo(confirmarAditivo, filtrarArtistasParam, filtrarJogadorParam);
    response = new Response(JSON.stringify({ success: true, data: resultadoAditivo }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } else if (url.pathname === "/api/prestigio/corrigir-assistir-tv-duplicado") {
    // Correção pontual (ver prestigioService.ts) pro prestígio/nível
    // inflado pelo bug de fragmentação de transmissão do Empire Hits (ver
    // tvController.ts agruparTransmissoes, corrigido em paralelo) — reverte
    // créditos de "assistir_tv" que caíram em sequência (<12min) pro mesmo
    // jogador. Idempotente (não roda 2x) e GET pra dar pra rodar colando a
    // URL no navegador, mesma filosofia do /atualizar acima.
    const resultado = await corrigirPrestigioAssistirTvDuplicado();
    response = new Response(JSON.stringify({ success: true, data: resultado }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } else if (url.pathname === "/api/prestigio/restaurar") {
    // Restaura o prestígio de todo mundo pro que era numa data de corte,
    // usando o histórico do Prestigio_Log como fonte de verdade (ver
    // restaurarPrestigioAteData em prestigioService.ts). Corte padrão:
    // ontem 00:30 no horário de Brasília. Roda em SIMULAÇÃO (não escreve
    // nada) a menos que venha "?confirmar=1" na URL — dá pra conferir a
    // lista de mudanças antes de aplicar de verdade.
    const confirmar = url.searchParams.get("confirmar") === "1";
    const corteParam = url.searchParams.get("ate");
    let corte: Date;
    if (corteParam) {
      corte = new Date(corteParam);
    } else {
      const agora = new Date();
      const ontemBRT = new Date(agora.getTime() - 24 * 60 * 60 * 1000);
      corte = new Date(
        Date.UTC(
          ontemBRT.getUTCFullYear(),
          ontemBRT.getUTCMonth(),
          ontemBRT.getUTCDate(),
          3,
          30,
          0,
        ),
      );
    }
    if (Number.isNaN(corte.getTime())) {
      response = new Response(
        JSON.stringify({ success: false, error: "Data de corte inválida (use ?ate=ISO)." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    } else {
      const resultado = await restaurarPrestigioAteData(corte, confirmar);
      response = new Response(JSON.stringify({ success: true, data: resultado }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
  } else if (url.pathname === "/api/prestigio/corrigir-reprocessamento-tv") {
    // Correção pontual (ver corrigirPrestigioAssistirTvPorJanela em
    // prestigioService.ts): reverte prestígio de "assistir_tv" creditado
    // dentro de uma janela de tempo — usada pro reprocessamento em massa
    // confirmado em 2026-09-10 (~12 transmissões antigas do Empire Hits
    // recreditadas de uma vez por causa da mudança de chave de dedup, já
    // corrigida em agruparTransmissoes/processarParticipacaoTV). Janela
    // padrão cobre o burst confirmado; ?desde=ISO e ?ate=ISO sobrescrevem.
    // Sempre simulação a menos que venha ?confirmar=1.
    const confirmarJanela = url.searchParams.get("confirmar") === "1";
    const desdeParam = url.searchParams.get("desde");
    const ateParam = url.searchParams.get("ate");
    const desdeJanela = desdeParam ? new Date(desdeParam) : new Date("2026-09-10T13:00:00.000Z");
    const ateJanela = ateParam ? new Date(ateParam) : new Date("2026-09-10T14:00:00.000Z");
    if (Number.isNaN(desdeJanela.getTime()) || Number.isNaN(ateJanela.getTime())) {
      response = new Response(
        JSON.stringify({ success: false, error: "Datas inválidas (use ?desde=ISO&ate=ISO)." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    } else {
      const resultado = await corrigirPrestigioAssistirTvPorJanela(
        desdeJanela,
        ateJanela,
        confirmarJanela,
      );
      response = new Response(JSON.stringify({ success: true, data: resultado }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
  } else if (url.pathname === "/api/registro/corrigir-reprocessamento-tv") {
    // Par do endpoint de prestígio acima: identifica exatamente quais
    // transmissões foram processadas duas vezes (marca de "processado" antes
    // E dentro da janela) e apaga só a ocorrência mais recente de cada
    // jogador+tipo em REGISTRO (a mais provável de ser a duplicata gravada
    // no reprocessamento). Mesma janela padrão do endpoint de prestígio;
    // sempre simulação a menos que venha ?confirmar=1.
    const confirmarRegistro = url.searchParams.get("confirmar") === "1";
    const desdeParamR = url.searchParams.get("desde");
    const ateParamR = url.searchParams.get("ate");
    const desdeJanelaR = desdeParamR ? new Date(desdeParamR) : new Date("2026-09-10T13:00:00.000Z");
    const ateJanelaR = ateParamR ? new Date(ateParamR) : new Date("2026-09-10T14:00:00.000Z");
    if (Number.isNaN(desdeJanelaR.getTime()) || Number.isNaN(ateJanelaR.getTime())) {
      response = new Response(
        JSON.stringify({ success: false, error: "Datas inválidas (use ?desde=ISO&ate=ISO)." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    } else {
      const resultado = await corrigirRegistroReprocessamentoTV(
        desdeJanelaR,
        ateJanelaR,
        confirmarRegistro,
      );
      response = new Response(JSON.stringify({ success: true, data: resultado }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
  } else if (url.pathname === "/api/social/corrigir-desalinhamento-posts") {
    // Correção pontual (ver corrigirDesalinhamentoSocialPosts em
    // socialController.ts): realinha linhas de SOCIAL_POSTS que saíram das
    // colunas A:M por causa do bug de range sem limite (já corrigido pra
    // sempre — createSocialPostController agora trava o range). Simulação
    // por padrão, ?confirmar=1 pra aplicar.
    const confirmarDesalinhamento = url.searchParams.get("confirmar") === "1";
    const resultadoDesalinhamento =
      await corrigirDesalinhamentoSocialPosts(confirmarDesalinhamento);
    response = new Response(JSON.stringify({ success: true, data: resultadoDesalinhamento }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } else if (url.pathname === "/api/social/limpar-linhas-orfas") {
    // Causa raiz do desalinhamento nº3 (ver limparLinhasOrfasSocialPosts em
    // socialController.ts): limpa linhas sem nenhum id mas com dado sobrando
    // isolado em A:M (sobra de incidentes antigos) que confundia a detecção
    // de tabela do append do Sheets. Simulação por padrão, ?confirmar=1.
    const confirmarLimpezaOrfas = url.searchParams.get("confirmar") === "1";
    const resultadoLimpezaOrfas = await limparLinhasOrfasSocialPosts(confirmarLimpezaOrfas);
    response = new Response(JSON.stringify({ success: true, data: resultadoLimpezaOrfas }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } else if (url.pathname === "/api/social/admin/dump-tail-posts") {
    response = await dumpTailPostsController(request);
  } else if (url.pathname === "/api/forum/rechavear-comentarios") {
    // Correção pontual (ver rechavearComentarios em forumController.ts):
    // move comentários órfãos de um "ID do tópico" antigo/instável pro ID
    // atual da mídia (ex: "CURSED BLESSED", que teve 8 comentários reais
    // presos sob um id de fallback antigo). Parâmetros: tipo (musica/album/
    // video), de (id antigo), para (id novo). Simulação por padrão,
    // ?confirmar=1 pra aplicar.
    const tipoRechave = url.searchParams.get("tipo") || "musica";
    const deTopic = url.searchParams.get("de") || "";
    const paraTopic = url.searchParams.get("para") || "";
    const confirmarRechave = url.searchParams.get("confirmar") === "1";
    if (!deTopic || !paraTopic) {
      response = new Response(
        JSON.stringify({ success: false, error: "Parâmetros 'de' e 'para' são obrigatórios." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    } else {
      const resultadoRechave = await rechavearComentarios(
        tipoRechave,
        deTopic,
        paraTopic,
        confirmarRechave,
      );
      response = new Response(JSON.stringify({ success: true, data: resultadoRechave }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
  } else if (url.pathname === "/api/acervo/metacritic") {
    response = await getMetacriticRankingController();
  } else if (url.pathname === "/api/acervo/pitchfork") {
    response = await getPitchforkController(request);
  } else if (url.pathname === "/api/acervo/pitchfork/comentarios") {
    response =
      request.method === "POST"
        ? await createPitchforkComentarioController(request)
        : await getPitchforkComentariosController(request);
  } else if (url.pathname === "/api/acervo/pitchfork/curtir") {
    response = await togglePitchforkCurtidaController(request);
  } else if (url.pathname === "/api/acervo/pitchfork/meses") {
    response = await getPitchforkMesesController();
  } else if (url.pathname === "/api/acervo/pitchfork/arquivo") {
    response = await getPitchforkArquivoController(request);
  } else if (url.pathname === "/api/social/posts") {
    response =
      request.method === "GET"
        ? await getSocialPostsController(request)
        : request.method === "POST"
          ? await createSocialPostController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/social/posts." }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/social/posts/editar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/posts/editar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await editSocialPostController(request);
  } else if (url.pathname === "/api/social/posts/deletar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/posts/deletar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await deleteSocialPostController(request);
  } else if (url.pathname === "/api/social/curtir") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/curtir." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await curtirSocialPostController(request, ctx);
  } else if (url.pathname === "/api/social/repostar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/repostar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await repostarSocialPostController(request, ctx);
  } else if (url.pathname === "/api/social/seguindo") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/social/seguindo." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await seguindoSocialController(request);
  } else if (url.pathname === "/api/social/perfil" || url.pathname === "/api/social/perfil/atividade") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: `Use GET para ${url.pathname}.` }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = url.pathname === "/api/social/perfil" ? await getSocialPerfilController(request) : await getSocialPerfilAtividadeController(request);
  } else if (url.pathname === "/api/social/seguir") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/seguir." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await seguirSocialController(request);
  } else if (url.pathname === "/api/social/comentarios") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/social/comentarios." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getSocialComentariosController(request);
  } else if (url.pathname === "/api/social/comentar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/comentar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await comentarSocialPostController(request, ctx);
  } else if (url.pathname === "/api/social/comentario/editar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/comentario/editar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await editSocialCommentController(request);
  } else if (url.pathname === "/api/tv/red-carpet") {
    response =
      request.method === "GET"
        ? await getRedCarpetFeedController(request)
        : request.method === "POST"
          ? await createRedCarpetPostController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/tv/red-carpet." }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/tv/red-carpet/curtir") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/tv/red-carpet/curtir." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await curtirRedCarpetPostController(request);
  } else if (url.pathname === "/api/tv/reacoes/tirar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/tv/reacoes/tirar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await tirarReacaoController(request);
  } else if (url.pathname === "/api/tv/chat/denunciar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/tv/chat/denunciar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await denunciarMensagemController(request, ctx);
  } else if (url.pathname === "/api/tv/chat/enviar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/tv/chat/enviar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await enviarMensagemChatController(request);
  } else if (url.pathname === "/api/tv/lembretes") {
    response =
      request.method === "GET"
        ? await listarLembretesController(request)
        : request.method === "POST"
          ? await gravarLembreteController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/tv/lembretes." }),
              { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/tv/red-carpet/ranking") {
    response = await getRedCarpetRankingController(request);
  } else if (url.pathname === "/api/tv/red-carpet/galeria") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/tv/red-carpet/galeria." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await listarGaleriaRedCarpetController(request);
  } else if (url.pathname === "/api/tv/red-carpet/deletar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/tv/red-carpet/deletar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await deleteRedCarpetPostController(request);
  } else if (url.pathname === "/api/tv/enquete") {
    response = await getEnqueteController(request);
  } else if (url.pathname === "/api/tv/enquetes") {
    response =
      request.method === "GET"
        ? await listarEnquetesChatController(request)
        : request.method === "POST"
          ? await criarEnqueteChatController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/tv/enquetes." }),
              { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/tv/enquetes/votantes") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/tv/enquetes/votantes." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await votantesEnqueteChatController(request);
  } else if (url.pathname === "/api/tv/enquetes/votar" || url.pathname === "/api/tv/enquetes/encerrar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: `Use POST para ${url.pathname}.` }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response =
      url.pathname === "/api/tv/enquetes/votar"
        ? await votarEnqueteChatController(request)
        : await encerrarEnqueteChatController(request);
  } else if (url.pathname === "/api/tv/enquete/responder") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/tv/enquete/responder." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await responderEnqueteController(request);
  } else if (url.pathname === "/api/social/perfis") {
    response =
      request.method === "GET"
        ? await getSocialPerfisController()
        : request.method === "POST"
          ? await saveSocialPerfilController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/social/perfis." }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (isPlaylistsPath) {
    if (url.pathname === "/api/playlists/excluir") {
      if (request.method !== "POST") {
        return new Response(
          JSON.stringify({ success: false, error: "Use POST para /api/playlists/excluir." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      response = await deletePlaylistController(request);
    } else if (url.pathname === "/api/playlists/catalogo") {
      if (request.method !== "GET") {
        return new Response(
          JSON.stringify({ success: false, error: "Use GET para /api/playlists/catalogo." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      response = await getPlaylistsCatalogoController();
    } else if (url.pathname === "/api/playlists/albuns") {
      if (request.method !== "POST") {
        return new Response(
          JSON.stringify({ success: false, error: "Use POST para /api/playlists/albuns." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      response = await criarAlbumAntigoController(request);
    } else if (url.pathname === "/api/playlists/albuns/editar") {
      if (request.method !== "POST") {
        return new Response(
          JSON.stringify({ success: false, error: "Use POST para /api/playlists/albuns/editar." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      response = await editarAlbumAntigoController(request);
    } else if (url.pathname === "/api/playlists/albuns/deletar") {
      if (request.method !== "POST") {
        return new Response(
          JSON.stringify({ success: false, error: "Use POST para /api/playlists/albuns/deletar." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      response = await deletarAlbumAntigoController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/migrar-legados") {
      response = await migrarAlbunsLegadosController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/diagnostico-duplicatas") {
      response = await diagnosticoDuplicatasLegadosController();
    } else if (url.pathname === "/api/playlists/albuns/admin/apagar-faixa-duplicada") {
      response = await apagarFaixaDuplicadaLegadoController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/mesclar-topicos-musica") {
      response = await mesclarTopicosMusicaController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/mesclar-albuns") {
      response = await mesclarAlbunsDuplicadosController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/diagnostico-album") {
      response = await diagnosticoAlbumLegadoController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/dump-linhas") {
      response = await dumpLinhasController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/fix-dutchess-les-lumieres") {
      response = await fixDutchessLesLumieresController();
    } else if (url.pathname === "/api/playlists/albuns/admin/corrigir-album-rayna-afterparty") {
      response = await corrigirAlbumRaynaAfterpartyController();
    } else if (url.pathname === "/api/playlists/albuns/admin/corrigir-album-follia-presave") {
      response = await corrigirAlbumFolliaPreSaveController();
    } else if (url.pathname === "/api/playlists/albuns/admin/reparar-datas-legados") {
      response = await repararDatasLegadosController(request);
    } else if (url.pathname === "/api/playlists/albuns/admin/debug-linha-edicao-charts") {
      response = await debugLinhaEdicaoChartsController(request);
    } else if (url.pathname === "/api/playlists") {
      response =
        request.method === "GET"
          ? await getPlaylistsController()
          : request.method === "POST"
            ? await savePlaylistController(request)
            : new Response(
                JSON.stringify({ success: false, error: "Use GET ou POST para /api/playlists." }),
                { status: 405, headers: { "Content-Type": "application/json" } },
              );
    } else {
      if (request.method !== "GET") {
        return new Response(
          JSON.stringify({ success: false, error: "Use GET para /api/playlists/:id." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      const id = decodeURIComponent(url.pathname.replace("/api/playlists/", ""));
      response = await getPlaylistByIdController(id);
    }
  } else if (isSalvosPath) {
    if (url.pathname === "/api/salvos/remover") {
      if (request.method !== "POST") {
        return new Response(
          JSON.stringify({ success: false, error: "Use POST para /api/salvos/remover." }),
          { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
        );
      }
      response = await removeSalvoController(request);
    } else {
      response =
        request.method === "GET"
          ? await getSalvosController(request)
          : request.method === "POST"
            ? await saveSalvoController(request)
            : new Response(
                JSON.stringify({ success: false, error: "Use GET ou POST para /api/salvos." }),
                { status: 405, headers: { "Content-Type": "application/json" } },
              );
    }
  } else if (isAlbunsAntigosPath) {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/albuns-antigos." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    if (url.pathname === "/api/albuns-antigos") {
      response = await getAlbunsAntigosController();
    } else {
      const id = decodeURIComponent(url.pathname.replace("/api/albuns-antigos/", ""));
      response = await getAlbumAntigoByIdController(id);
    }
  } else if (url.pathname === "/api/ponto") {
    if (request.method !== "GET") {
      return new Response(JSON.stringify({ success: false, error: "Use GET para /api/ponto." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await getPontosController(request);
  } else if (url.pathname === "/api/ponto/salvar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/ponto/salvar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await salvarPontoCelulaController(request);
  } else if (url.pathname === "/api/ponto/distribuir-aleatorio") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/ponto/distribuir-aleatorio." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await distribuirPontosAleatorioController(request);
  } else if (url.pathname === "/api/ponto/playlists") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/ponto/playlists." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getInvestimentosController(request);
  } else if (url.pathname === "/api/ponto/playlists/iniciar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/ponto/playlists/iniciar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await iniciarInvestimentoController(request);
  } else if (url.pathname === "/api/ponto/playlists/investir") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/ponto/playlists/investir." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await investirPlaylistController(request);
  } else if (url.pathname === "/api/ponto/limpar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/ponto/limpar." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await limparPontoCelulaController(request);
  } else if (url.pathname === "/api/ponto/valores") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/ponto/valores." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await listarValoresPontoController(request);
  } else if (url.pathname === "/api/ponto/playlists/limpar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/ponto/playlists/limpar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await limparInvestimentoController(request);
  } else if (url.pathname === "/api/empire-tv/gifs") {
    response = await listTvChatGifsController();
  } else if (url.pathname === "/api/empire-tv/gifs/usar") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ success: false, error: "Método não permitido." }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }
    response = await registrarUsoGifController(request);
  } else if (
    url.pathname === "/api/artistas/perfil" ||
    url.pathname === "/api/artistas/generos" ||
    url.pathname === "/api/admin/artistas/importar" ||
    url.pathname === "/api/admin/artistas/atualizar-da-planilha"
  ) {
    // Perfil do artista no espelho D1 (+ rotas de admin de importação/atualização)
    const { artistasPerfilController } = await import("../controllers/artistasPerfilController");
    response = await artistasPerfilController(request, ctx);
  } else if (url.pathname === "/api/artistas/vincular") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/artistas/vincular." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await vincularArtistaController(request);
  } else if (url.pathname === "/api/artistas/criar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/artistas/criar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await criarArtistaController(request);
  } else if (url.pathname === "/api/artistas/foto") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/artistas/foto." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await setArtistFotoController(request, ctx);
  } else if (url.pathname === "/api/artistas/biografia") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/artistas/biografia." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await setArtistBiografiaController(request, ctx);
  } else if (url.pathname === "/api/artistas/capa") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/artistas/capa." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await setArtistCapaController(request, ctx);
  } else if (url.pathname === "/api/artistas/rescisao") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/artistas/rescisao." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await rescisaoController(request);
  } else if (url.pathname === "/api/tv/presenca") {
    response =
      request.method === "GET"
        ? await listarPresencaTVController(request)
        : request.method === "POST"
          ? await registrarPresencaTVController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/tv/presenca." }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/tv/evento-transmissao") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ ok: false, erro: "Use POST para /api/tv/evento-transmissao." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await registrarEventoTransmissaoController(request);
  } else if (url.pathname === "/api/uso") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Use POST para /api/uso." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await registrarUsoController(request);
  } else if (url.pathname === "/api/admin/registro-album-faixas") {
    response = await registroAlbumFaixasAdminController(request);
  } else if (url.pathname === "/api/uso/resumo") {
    if (request.method !== "GET") {
      return new Response(JSON.stringify({ ok: false, erro: "Use GET para /api/uso/resumo." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await resumoUsoController(request);
  } else if (url.pathname === "/api/beta/estado") {
    if (request.method !== "GET") {
      return new Response(JSON.stringify({ ok: false, erro: "Use GET para /api/beta/estado." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await betaEstadoController(request);
  } else if (url.pathname === "/api/beta/escolha") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Use POST para /api/beta/escolha." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await betaEscolhaController(request, ctx);
  } else if (url.pathname === "/api/beta/boas-vindas") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Use POST para /api/beta/boas-vindas." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await betaBoasVindasController(request);
  } else if (url.pathname === "/api/beta/reporte") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Use POST para /api/beta/reporte." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await betaReporteController(request, ctx);
  } else if (url.pathname === "/api/beta/reportes") {
    if (request.method !== "GET") {
      return new Response(JSON.stringify({ ok: false, erro: "Use GET para /api/beta/reportes." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await betaReportesController(request);
  } else if (url.pathname === "/api/beta/reporte/status") {
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ ok: false, erro: "Use POST para /api/beta/reporte/status." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await betaReporteStatusController(request);
  } else if (url.pathname === "/api/beta/config") {
    if (request.method === "GET") response = await betaConfigGetController(request);
    else if (request.method === "POST") response = await betaConfigPostController(request);
    else {
      return new Response(JSON.stringify({ ok: false, erro: "Use GET ou POST para /api/beta/config." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
  } else if (url.pathname === "/api/tv/kick-hls") {
    response = await kickHlsTesteController(request);
  } else if (url.pathname === "/api/tv/evento-admin") {
    if (request.method !== "POST" && request.method !== "GET") {
      return new Response(
        JSON.stringify({ ok: false, erro: "Use GET ou POST para /api/tv/evento-admin." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response =
      request.method === "GET" ? await lerEventoAdminController(request) : await registrarEventoAdminController(request);
  } else if (url.pathname === "/api/tv/processar-participacao") {
    // Aceita GET também, pra dar pra colar a URL direto no navegador sem
    // precisar de console/curl — mesma filosofia dos outros endpoints de
    // correção pontual.
    try {
      const resultado = await processarParticipacaoTV();
      response = new Response(JSON.stringify({ success: true, data: resultado }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    } catch (error: any) {
      response = new Response(
        JSON.stringify({
          success: false,
          error: error.message || "Erro ao processar participação.",
        }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }
  } else if (url.pathname === "/api/social/news") {
    response =
      request.method === "GET"
        ? await getSocialNewsController()
        : request.method === "POST"
          ? await saveSocialNewsController(request)
          : new Response(
              JSON.stringify({ success: false, error: "Use GET ou POST para /api/social/news." }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/social/news/editar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/news/editar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await editSocialNewsController(request);
  } else if (url.pathname === "/api/social/news/deletar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/news/deletar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await deleteSocialNewsController(request);
  } else if (url.pathname === "/api/social/banners") {
    response =
      request.method === "GET"
        ? await getSocialBannersController()
        : request.method === "POST"
          ? await saveSocialBannerController(request)
          : new Response(
              JSON.stringify({
                success: false,
                error: "Use GET ou POST para /api/social/banners.",
              }),
              { status: 405, headers: { "Content-Type": "application/json" } },
            );
  } else if (url.pathname === "/api/social/banners/deletar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/social/banners/deletar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await deleteSocialBannerController(request);
  } else if (url.pathname === "/api/auth/login") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/auth/login." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await loginController(request);
  } else if (url.pathname === "/api/auth/admin-impersonar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/auth/admin-impersonar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await adminImpersonarController(request);
  } else if (url.pathname === "/api/charts") {
    response = await chartsApiController(request);
  } else if (url.pathname === "/api/musica-foco" || url.pathname === "/api/musica-foco/paises") {
    const { musicaFocoController } = await import("../controllers/musicaFocoController");
    response = await musicaFocoController(request, url.pathname.endsWith("/paises") ? "paises" : "");
  } else if (url.pathname === "/api/charts/ingest") {
    // Envio semanal da aba DADOS pelo Google (POST + Bearer CHARTS_INGEST_TOKEN).
    response = await chartsIngestController(request);
  } else if (url.pathname === "/api/charts/admin/debug-realtime-covers") {
    response = await debugRealtimeCoversController();
  } else if (url.pathname === "/api/auth/admin/usuarios") {
    response = await adminListarUsuariosController(request);
  } else if (url.pathname === "/api/auth/admin/acao") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/auth/admin/acao." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await adminAcaoUsuarioController(request);
  } else if (url.pathname === "/api/auth/heartbeat") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/auth/heartbeat." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await authHeartbeatController(request);
  } else if (url.pathname === "/api/auth/perfil") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/auth/perfil." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await updateProfileController(request);
  } else if (url.pathname === "/api/auth/trocar-senha") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/auth/trocar-senha." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await trocarSenhaController(request);
  } else if (url.pathname === "/api/forum/comment") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/forum/comment." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await createCommentController(request, ctx);
  } else if (url.pathname === "/api/forum/comments") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/forum/comments." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getCommentsController(request);
  } else if (url.pathname === "/api/forum/comment-reaction") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/forum/comment-reaction." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await toggleCommentReactionController(request);
  } else if (url.pathname === "/api/forum/atividade-recente") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/forum/atividade-recente." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getAtividadeRecenteController();
  } else if (url.pathname === "/api/forum/resumo") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/forum/resumo." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getForumResumoController();
  } else if (url.pathname === "/api/biblioteca" || url.pathname === "/api/biblioteca/salvar" || url.pathname === "/api/biblioteca/remover") {
    // Biblioteca do Catálogo (Beta): jogador sempre pela sessão; leitura só das linhas dele, gravação só no toque do ♡.
    const metodo = url.pathname === "/api/biblioteca" ? "GET" : "POST";
    if (request.method !== metodo) {
      return new Response(
        JSON.stringify({ success: false, error: `Use ${metodo} para ${url.pathname}.` }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response =
      url.pathname === "/api/biblioteca"
        ? await listarBibliotecaController(request)
        : url.pathname === "/api/biblioteca/salvar"
          ? await salvarBibliotecaController(request)
          : await removerBibliotecaController(request);
  } else if (url.pathname === "/api/forum/comment-edit") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/forum/comment-edit." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await editCommentController(request);
  } else if (url.pathname === "/api/forum/meus-comentarios") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/forum/meus-comentarios." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getMeusComentariosController(request);
  } else if (url.pathname === "/api/notificacoes") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/notificacoes." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getNotificacoesController(request);
  } else if (url.pathname === "/api/notificacoes/marcar-lidas") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/notificacoes/marcar-lidas." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await marcarNotificacoesLidasController(request);
  } else if (url.pathname === "/api/notificacoes/marcar-lida") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/notificacoes/marcar-lida." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await marcarNotificacaoLidaController(request);
  } else if (url.pathname === "/api/notificacoes/admin/backfill-forum") {
    response = await backfillNotificacoesForumController(request);
  } else if (url.pathname === "/api/notificacoes/admin/diag") {
    response = await diagNotificacoesController(request);
  } else if (url.pathname === "/api/notificacoes/preferencias") {
    if (request.method === "GET") response = await getPreferenciasNotificacaoController(request);
    else if (request.method === "POST") response = await salvarPreferenciasNotificacaoController(request);
    else
      return new Response(
        JSON.stringify({ success: false, error: "Use GET ou POST para /api/notificacoes/preferencias." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
  } else if (url.pathname === "/api/notificacoes/push/inscrever") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/notificacoes/push/inscrever." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await inscreverPushController(request);
  } else if (url.pathname === "/api/notificacoes/push/desinscrever") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/notificacoes/push/desinscrever." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await desinscreverPushController(request);
  } else if (url.pathname === "/api/turnes/locais") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/turnes/locais." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getLocaisTurneController();
  } else if (url.pathname === "/api/turnes/simular") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/simular." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await simularTurneController(request);
  } else if (url.pathname === "/api/turnes") {
    if (request.method !== "GET") {
      return new Response(JSON.stringify({ success: false, error: "Use GET para /api/turnes." }), {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    response = await getTurnesController(request);
  } else if (url.pathname === "/api/projetos") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/projetos." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await getProjetosController(request);
  } else if (url.pathname === "/api/turnes/detalhe") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/turnes/detalhe." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getTurneDetalheController(request);
  } else if (url.pathname === "/api/turnes/criar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/criar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await criarTurneController(request);
  } else if (url.pathname === "/api/turnes/comprar-simples") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/comprar-simples." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await comprarTurneSimplesController(request);
  } else if (url.pathname === "/api/turnes/acao") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/acao." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await realizarAcaoDiaController(request);
  } else if (url.pathname === "/api/turnes/acao/editar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/acao/editar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await editarAcaoDiaController(request);
  } else if (url.pathname === "/api/turnes/editar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/editar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await editarTourInfoController(request);
  } else if (url.pathname === "/api/turnes/comentarios") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/turnes/comentarios." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getComentariosTurneController(request);
  } else if (url.pathname === "/api/turnes/comentar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/turnes/comentar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await comentarTurneController(request);
  } else if (url.pathname === "/api/turnes/missoes") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/turnes/missoes." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getMissoesController(request);
  } else if (url.pathname === "/api/turnes/proximas-globais") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/turnes/proximas-globais." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await getProximasGlobaisController();
  } else if (url.pathname === "/api/turnes/feed") {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET para /api/turnes/feed." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await getFeedGlobalController(request);
  } else if (url.pathname === "/api/festivais/inscricao") {
    if (request.method === "GET") {
      response = await getFestivalInscricaoController(request);
    } else if (request.method === "POST") {
      response = await postFestivalInscricaoController(request);
    } else {
      return new Response(
        JSON.stringify({ success: false, error: "Use GET ou POST para /api/festivais/inscricao." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
  } else if (url.pathname === "/api/festivais/popup-status") {
    response = await popupFestivalStatusController(request);
  } else if (url.pathname === "/api/festivais/popup-dismiss") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/festivais/popup-dismiss." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await popupFestivalDismissController(request);
  } else if (url.pathname === "/api/premiacoes/awards") {
    response = await getPremiacoesAwardsController();
  } else if (url.pathname === "/api/premiacoes/categorias") {
    response = await getPremiacoesCategoriasController(request);
  } else if (url.pathname === "/api/premiacoes/preencher") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/premiacoes/preencher." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await postPremiacoesPreencherController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/awards") {
    response = await listarPremiacoesIndicarController();
  } else if (url.pathname === "/api/premiacoes/indicar/categorias") {
    response = await listarCategoriasIndicarController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/candidatos") {
    response = await listarCandidatosIndicarController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/minhas") {
    response = await listarMinhasIndicacoesController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/criar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/premiacoes/indicar/criar." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await criarIndicacaoController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/remover") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/premiacoes/indicar/remover." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await removerIndicacaoController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/popup-status") {
    response = await popupVmaStatusController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/popup-dismiss") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/premiacoes/indicar/popup-dismiss.",
        }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await popupVmaDismissController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/admin/popup-reset") {
    response = await adminPopupVmaResetController(request);
  } else if (url.pathname === "/api/premiacoes/indicar/admin/popup-limpar-tudo") {
    response = await adminPopupVmaLimparTudoController();
  } else if (url.pathname === "/api/premiacoes/indicar/admin/dump") {
    response = await adminDumpPremiacaoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/awards") {
    response = await listarPremiacoesVotacaoController();
  } else if (url.pathname === "/api/premiacoes/votacao/categorias") {
    response = await listarCategoriasVotacaoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/indicados") {
    response = await listarIndicadosVotacaoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/nota") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/premiacoes/votacao/nota." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await registrarNotaVotacaoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/voto") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/premiacoes/votacao/voto." }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await registrarVotoVotacaoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/termo-status") {
    response = await statusTermoVotoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/termo-aceitar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/premiacoes/votacao/termo-aceitar.",
        }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await aceitarTermoVotoController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/popup-status") {
    response = await popupVotacaoStatusController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/popup-dismiss") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/premiacoes/votacao/popup-dismiss.",
        }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await popupVotacaoDismissController(request);
  } else if (url.pathname === "/api/premiacoes/votacao/admin/popup-reset") {
    response = await adminPopupVotacaoResetController(request);
  } else if (url.pathname === "/api/premiacoes/performance/status") {
    response = await statusPerformanceController(request);
  } else if (url.pathname === "/api/premiacoes/performance/responder") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/premiacoes/performance/responder.",
        }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await responderPerformanceController(request);
  } else if (url.pathname === "/api/premiacoes/performance/pendentes") {
    response = await pendentesPerformanceController(request);
  } else if (url.pathname === "/api/premiacoes/performance/enviar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Use POST para /api/premiacoes/performance/enviar.",
        }),
        {
          status: 405,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    response = await enviarPerformanceController(request);
  } else if (url.pathname === "/api/awards") {
    response = await getAwardsListController();
  } else if (url.pathname === "/api/awards/detalhe") {
    response = await getAwardDetalheController(request);
  } else if (url.pathname === "/api/awards/artista") {
    response = await getArtistAwardsController(request);
  } else if (url.pathname === "/api/awards/todos") {
    response = await getAwardsFlatController();
  } else if (url.pathname === "/api/premiacoes/admin/fill-grammy-2026") {
    response = await adminFillGrammy2026Controller();
  } else if (url.pathname === "/api/musicas/admin/fix-boulangerie-audio") {
    response = await adminFixBoulangerieAudioController();
  } else if (url.pathname === "/api/gestao/admin/diagnostico-musica") {
    response = await diagnosticoMusicaController(request);
  } else if (url.pathname === "/api/gestao/admin/reparar-musicas-sem-codigo") {
    const { adminRepararMusicasSemCodigoController } = await import(
      "../controllers/adminRepararMusicasSemCodigoController"
    );
    response = await adminRepararMusicasSemCodigoController(request);
  } else if (url.pathname === "/api/gestao/admin/dump-linhas-musicas") {
    response = await adminDumpLinhasMusicasController(request);
  } else if (url.pathname === "/api/gestao/admin/diag-faixas-samantha") {
    response = await adminDiagFaixasSamanthaController();
  } else if (url.pathname === "/api/gestao/admin/relancar-faixas-faltantes-presave") {
    response = await adminRelancarFaixasFaltantesPreSaveController(request);
  } else if (url.pathname === "/api/gestao/admin/fix-duplicata-its-over") {
    response = await adminFixDuplicataItsOverController(request);
  } else if (url.pathname === "/api/gestao/admin/diag-edicao-charts-its-over") {
    response = await adminDiagEdicaoChartsItsOverController(request);
  } else if (url.pathname === "/api/gestao/admin/fix-codigos-faltantes-samantha") {
    response = await adminFixCodigosFaltantesSamanthaController(request);
  } else if (url.pathname === "/api/gestao/admin/diag-justino-albuns") {
    response = await adminDiagJustinoAlbunsController();
  } else if (url.pathname === "/api/gestao/admin/testar-festival-inscricao") {
    response = await adminTestarFestivalInscricaoController();
  } else if (url.pathname === "/api/gestao/admin/dump-linhas-albuns") {
    response = await adminDumpLinhasAlbunsController(request);
  } else if (url.pathname === "/api/gestao/admin/diag-match-albuns") {
    response = await adminDiagMatchAlbunsController(request);
  } else if (url.pathname === "/api/gestao/admin/diag-album-amanda-brokne") {
    response = await adminDiagAlbumAmandaBrokneController();
  } else if (url.pathname === "/api/gestao/admin/fix-album-amanda-brokne") {
    response = await adminFixAlbumAmandaBrokneController(request);
  } else if (url.pathname === "/api/gestao/admin/fix-presave-bonus-samantha") {
    response = await adminFixPresaveBonusSamanthaController(request);
  } else if (url.pathname === "/api/gestao/admin/backfill-tracklist-amanda-brokne") {
    response = await adminBackfillTracklistAmandaBrokneController(request);
  } else if (url.pathname === "/api/gestao/admin/merge-albuns-amanda-brokne") {
    response = await adminMergeAlbunsAmandaBrokneController(request);
  } else if (url.pathname === "/api/gestao/admin/reverter-faixas-marco") {
    response = await adminReverterFaixasMarcoController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-follia-comentario") {
    response = await adminDiagFolliaComentarioController();
  } else if (url.pathname === "/api/empire-play/admin/teste-forum-follia") {
    response = await adminTesteForumFolliaController();
  } else if (url.pathname === "/api/gestao/admin/backfill-vinculo-video") {
    response = await backfillVinculoVideoController(request);
  } else if (url.pathname === "/api/gestao/admin/fix-vernissage-edicao-charts") {
    response = await adminFixVernissageEdicaoChartsController();
  } else if (url.pathname === "/api/ponto/playlists/admin/fix-duplicata-samantha-cooper") {
    response = await adminFixDuplicataInvestimentoController();
  } else if (url.pathname === "/api/empire-play/admin/fix-fuori-rotta-topico") {
    response = await adminFixFuoriRottaTopicoController();
  } else if (url.pathname === "/api/market/admin/diagnostico-banner-max-gorghan") {
    response = await adminDiagMaxGorghanBannerController();
  } else if (url.pathname === "/api/turnes/admin/diagnostico-artista") {
    response = await adminDiagTurneArtistaController(request);
  } else if (url.pathname === "/api/artistas/admin/diagnostico-infos-acts") {
    response = await adminDiagInfosActsController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-semanas-chart") {
    response = await adminDiagSemanasChartController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-comentarios") {
    response = await adminDiagComentariosController();
  } else if (url.pathname === "/api/empire-play/admin/backfill-ids-musicas") {
    response = await adminBackfillTopicIdsController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-comentario-perdido") {
    response = await adminDiagComentarioPerdidoController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-comentario-audit-log-july-hugo") {
    response = await adminFixComentarioAuditLogJulyHugoController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-banner-opcoes") {
    response = await adminDiagBannerOpcoesController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-tamanho-dados") {
    response = await adminDiagTamanhoDadosController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-auditoria-colunas-videos") {
    // Auditoria coluna-por-coluna de TODA a tabela midia (tipo='video')
    // contra o Sheets "Music Videos" de verdade — SOMENTE LEITURA.
    response = await adminDiagAuditoriaColunasVideosController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-auditoria-colunas-musicas") {
    // Auditoria coluna-por-coluna de TODA a tabela midia (tipo='musica')
    // contra o Sheets "Musicas" de verdade — SOMENTE LEITURA (lê D1 e
    // Sheets, nunca grava). Ver adminDiagReconciliacaoGapsController.ts.
    response = await adminDiagAuditoriaColunasMusicasController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-reconciliacao-gaps") {
    // Investigação dos 3 gaps revelados pela migração de 2026-10-13
    // (Gap A: vínculo música-álbum; Gap B: 6 músicas da Rayna sem tópico;
    // Gap C: 11 comentários órfãos por FK) — 100% leitura, nunca grava.
    response = await adminDiagReconciliacaoGapsController();
  } else if (url.pathname === "/api/empire-play/admin/alter-catalogo-d1-add-tipos") {
    // Tarefa 3 (reconciliação D1 música) — ALTER TABLE em produção. NUNCA
    // rodar sem aprovação explícita do usuário (ver comentário no
    // controller); só chamado manualmente via admin-call.yml.
    response = await adminAlterCatalogoD1AddTiposController();
  } else if (url.pathname === "/api/empire-play/admin/reset-catalogo-d1") {
    // DROP + recriação total das tabelas (midia/comentario/reacao) —
    // destrutivo, só chamado manualmente via admin-call.yml, só depois de
    // aprovação explícita do usuário (pedido em 2026-10-14 pra recomeçar a
    // migração do zero).
    response = await adminResetCatalogoD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/criar-tabela-musicas") {
    response = await adminCriarTabelaMusicasController();
  } else if (url.pathname === "/api/empire-play/admin/migrar-musicas-d1") {
    response = await adminMigrarMusicasD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/criar-tabela-comentarios-musicas") {
    response = await adminCriarTabelaComentariosMusicasController();
  } else if (url.pathname === "/api/empire-play/admin/migrar-comentarios-musicas-d1") {
    response = await adminMigrarComentariosMusicasD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/criar-tabela-comentarios-albuns") {
    response = await adminCriarTabelaComentariosAlbunsController();
  } else if (url.pathname === "/api/empire-play/admin/migrar-comentarios-albuns-d1") {
    response = await adminMigrarComentariosAlbunsD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-orfaos-comentarios") {
    response = await adminDiagOrfaosComentariosController();
  } else if (url.pathname === "/api/empire-play/admin/backfill-codigo-unico-musicas") {
    response = await adminBackfillCodigoUnicoMusicasController();
  } else if (url.pathname === "/api/empire-play/admin/recriar-tabelas-musicas-d1") {
    // DROP + recriação de musicas/comentarios_musicas com codigo_unico como
    // PK (pivot 2026-10-14) — destrutivo só nessas 2 tabelas, chamado
    // manualmente via admin-call.yml antes de remigrar.
    response = await adminRecriarTabelasMusicasD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/reconciliar-musicas-d1") {
    // Planilha -> D1 da aba Musicas (musicasReconciliacaoD1.ts). Sem parâmetro = simulação.
    // ?confirmar=1 aplica; &forcar=1 libera exclusão acima do teto de segurança.
    response = await adminReconciliarMusicasD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/corrigir-codigos-musicas") {
    response = await adminCorrigirCodigosMusicasController(request);
  } else if (url.pathname === "/api/empire-play/admin/topico-comentarios-musicas") {
    response = await adminTopicoComentariosMusicasController(request);
  } else if (url.pathname === "/api/empire-play/admin/musicas-chave-d1") {
    response = await adminMusicasChaveD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-musicas-versoes-d1") {
    response = await adminDiagMusicasVersoesD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/espelho-albuns-d1") {
    // Migração dos álbuns pro D1 (2026-11-14) — ver espelhoAbasD1.ts.
    response = await adminEspelhoAlbunsD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/comparar-albuns-d1") {
    response = await adminCompararAlbunsD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/leitura-albuns-d1") {
    response = await adminLeituraAlbunsD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/apagar-teste-bot-album") {
    response = await adminApagarTesteBotAlbumController(request);
  } else if (url.pathname === "/api/empire-play/admin/criar-tabelas-videos-d1") {
    // Migração de vídeos pro D1 (2026-11-13) — ver adminMigracaoVideosD1Controller.ts.
    response = await adminCriarTabelasVideosD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/migrar-videos-d1") {
    response = await adminMigrarVideosD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/migrar-comentarios-videos-d1") {
    response = await adminMigrarComentariosVideosD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/validar-videos-d1") {
    response = await adminValidarVideosD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/comparar-leitura-videos-d1") {
    response = await adminCompararLeituraVideosD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/leitura-videos-d1") {
    response = await adminLeituraVideosD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/comparar-comentarios-por-topico-d1") {
    response = await adminCompararComentariosPorTopicoD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/comentarios-por-topico-d1") {
    response = await adminComentariosPorTopicoD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-forum-rapido-videos") {
    response = await adminDiagForumRapidoVideosController(request);
  } else if (url.pathname === "/api/empire-play/admin/forum-rapido-videos") {
    response = await adminForumRapidoVideosController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-comentarios-videos-orfaos") {
    response = await adminDiagComentariosVideosOrfaosController();
  } else if (url.pathname === "/api/empire-play/admin/fix-comentarios-videos-orfaos") {
    response = await adminFixComentariosVideosOrfaosController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-contagem-musicas-d1") {
    response = await adminDiagContagemMusicasD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-faixa-pendente") {
    response = await adminDiagFaixaPendenteController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-musica-por-topico") {
    response = await adminDiagMusicaPorTopicoController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-faixa-rayna-i-am-hollywood") {
    response = await adminFixFaixaRaynaController();
  } else if (url.pathname === "/api/empire-play/admin/fix-faixa-ted-nostalgic-traveller") {
    response = await adminFixFaixaTedController();
  } else if (url.pathname === "/api/empire-play/admin/limpar-comentarios-ted") {
    response = await adminLimparComentariosTedController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-comentarios-ted") {
    response = await adminDiagComentariosTedController();
  } else if (url.pathname === "/api/empire-play/admin/fix-topicid-comentarios-ted") {
    response = await adminFixTopicIdComentariosTedController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-video") {
    response = await adminDiagVideoController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-video-wesley") {
    response = await adminDiagVideoWesleyController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-registro") {
    response = await adminDiagRegistroController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-loreena") {
    response = await adminDiagLoreenaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-follia") {
    response = await adminDiagFolliaController();
  } else if (url.pathname === "/api/empire-play/admin/parar-presave-follia") {
    response = await adminStopFolliaPresaveController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-follia-faixas") {
    response = await adminDiagFolliaFaixasController();
  } else if (url.pathname === "/api/empire-play/admin/limpar-follia-duplicados") {
    response = await adminLimparFolliaDuplicadosController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-follia-faixas") {
    response = await adminFixFolliaFaixasController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-follia-coluna-l") {
    response = await adminFixFolliaColunaLController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-musicas-corruptas") {
    response = await adminDiagMusicasCorruptasController(request);
  } else if (url.pathname === "/api/empire-play/admin/limpar-musicas-deslocadas") {
    response = await adminLimparMusicasDeslocadasController(request);
  } else if (url.pathname === "/api/empire-play/admin/recuperar-follia-faixas") {
    response = await adminRecuperarFolliaFaixasController(request);
  } else if (url.pathname === "/api/empire-play/admin/finalizar-follia-faixas") {
    response = await adminFinalizarFolliaFaixasController(request);
  } else if (url.pathname === "/api/empire-play/admin/vincular-faixas-existentes-follia") {
    response = await adminVincularFaixasExistentesFolliaController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-week-off") {
    response = await adminDiagWeekOffController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-follia-topicos") {
    response = await adminDiagFolliaTopicosController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-follia-album-raw") {
    response = await adminDiagFolliaAlbumRawController();
  } else if (url.pathname === "/api/empire-play/admin/fix-follia-album-titulo") {
    response = await adminFixFolliaAlbumTituloController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-edicao-charts-albuns-header") {
    response = await adminDiagEdicaoChartsAlbunsHeaderController();
  } else if (url.pathname === "/api/empire-play/admin/fix-follia-presave-coluna") {
    response = await adminFixFolliaPresaveColunaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-follia-presave-campanha") {
    response = await adminDiagFolliaPresaveCampanhaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-alchimia-faixa") {
    response = await adminDiagAlchimiaFaixaController();
  } else if (url.pathname === "/api/empire-play/admin/fix-alchimia-titulo") {
    response = await adminFixAlchimiaTituloController();
  } else if (url.pathname === "/api/empire-play/admin/vincular-mv-alchimia") {
    response = await adminVincularMvAlchimiaController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-music-videos-alchimia") {
    response = await adminDiagMusicVideosAlchimiaController();
  } else if (url.pathname === "/api/empire-play/admin/fix-duplicata-mv-alchimia") {
    response = await adminFixDuplicataMvAlchimiaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-midia-fantasma-alchimia") {
    response = await adminDiagMidiaFantasmaAlchimiaController();
  } else if (url.pathname === "/api/empire-play/admin/gerar-resultados-vma") {
    response = await adminGerarResultadosVmaController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-foto-usuario") {
    response = await adminDiagFotoUsuarioController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-lancamentos-follia") {
    response = await adminDiagLancamentosFolliaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-lancamentos-gap") {
    response = await adminDiagLancamentosGapController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-match-falhando") {
    response = await adminDiagMatchFalhandoController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-album-record-follia") {
    response = await adminDiagAlbumRecordFolliaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-infos-acts-hayley") {
    response = await adminDiagInfosActsHayleyController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-infos-acts-linha-corrompida") {
    response = await adminFixInfosActsLinhaCorrompidaController(request);
  } else if (url.pathname === "/api/empire-play/admin/migrar-faixas-pendentes") {
    response = await adminMigrarFaixasPendentesController(request);
  } else if (url.pathname === "/api/empire-play/admin/backfill-infos-acts") {
    response = await adminBackfillInfosActsController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-ultimos-logs") {
    response = await adminDiagUltimosLogsController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-ultimas-linhas-infos-acts") {
    response = await adminDiagUltimasLinhasInfosActsController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-coluna-errada-infos-acts") {
    response = await adminFixColunaErradaInfosActsController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-cabecalho-infos-acts") {
    response = await adminDiagCabecalhoInfosActsController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-foto-artistas-antiga") {
    response = await adminDiagFotoArtistasAntigaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-buscar-usuario") {
    response = await adminDiagBuscarUsuarioController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-comparar-musica-d1") {
    response = await adminDiagCompararMusicaD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-backfill-musica-d1") {
    response = await adminFixBackfillMusicaD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-edicao-charts-codigo") {
    response = await adminDiagEdicaoChartsCodigoController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-valtotal-distribuicao") {
    response = await adminDiagValTotalDistribuicaoController();
  } else if (url.pathname === "/api/empire-play/admin/fix-he-hayley-pendente") {
    response = await adminFixHeHayleyPendenteController();
  } else if (url.pathname === "/api/empire-play/admin/fix-varredura-pendentes-d1") {
    response = await adminFixVarreduraPendentesD1Controller(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-chart-sheet-row") {
    response = await adminDiagChartSheetRowController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-usuario-artista") {
    response = await adminDiagUsuarioArtistaController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-formula-pais") {
    response = await adminDiagFormulaPaisController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-formula-pais-locale") {
    response = await adminFixFormulaPaisLocaleController(request);
  } else if (url.pathname === "/api/empire-play/admin/restore-formula-pais-africa-alemanha") {
    response = await adminRestoreFormulaPaisController();
  } else if (url.pathname === "/api/empire-play/admin/diag-tamanho-abas-fonte") {
    response = await adminDiagTamanhoAbasFonteController();
  } else if (url.pathname === "/api/empire-play/admin/diag-codigo-album") {
    response = await adminDiagCodigoAlbumController(request);
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-presave-campanha-artista") {
    response = await adminDiagPresaveCampanhaArtistaController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-presave-samantha-jessica") {
    response = await adminFixPresaveSamanthaJessicaController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-presave-duplicado") {
    response = await adminDiagPresaveDuplicadoController();
  } else if (url.pathname === "/api/empire-play/admin/parar-presave-duplicado") {
    response = await adminPararPresaveDuplicadoController(request);
  } else if (url.pathname === "/api/empire-play/admin/limpar-duplicados-derby") {
    response = await adminLimparDuplicadosDerbyController(request);
  } else if (url.pathname === "/api/empire-play/admin/limpar-faixas-duplicadas-derby") {
    response = await adminLimparFaixasDuplicadasDerbyController(request);
  } else if (url.pathname === "/api/empire-play/admin/dump-extra-albuns") {
    response = await adminDumpExtraAlbunsController();
  } else if (url.pathname === "/api/empire-play/admin/limpar-restante-derby") {
    response = await adminLimparRestanteDerbyController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-faixas-presave-derby") {
    response = await adminDiagFaixasPresaveDerbyController();
  } else if (url.pathname === "/api/empire-play/admin/recriar-faixas-faltando-derby") {
    response = await adminRecriarFaixasFaltandoDerbyController(request);
  } else if (url.pathname === "/api/empire-play/admin/limpar-shop-errado-derby") {
    response = await adminLimparShopErradoDerbyController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-comentario-sumido") {
    response = await adminDiagComentarioSumidoController();
  } else if (url.pathname === "/api/empire-play/admin/fix-feats-derby") {
    response = await adminFixFeatsDerbyController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-logs-nosotros") {
    response = await adminDiagLogsNosotrosController();
  } else if (url.pathname === "/api/empire-play/admin/diag-nobodys-wife") {
    response = await adminDiagNobodysWifeController();
  } else if (url.pathname === "/api/empire-play/admin/fix-nobodys-wife") {
    response = await adminFixNobodysWifeController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-comentario-sumido-v2") {
    response = await adminDiagComentarioSumidoGenericoController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-codigo-duplicado") {
    response = await adminDiagCodigoDuplicadoController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-topicid") {
    response = await adminDiagTopicIdController(request);
  } else if (url.pathname === "/api/empire-play/admin/diag-comentario-por-topico") {
    response = await adminDiagComentarioPorTopicoController(request);
  } else if (url.pathname === "/api/empire-play/admin/buscar-logs") {
    response = await adminBuscarLogsController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-stamp-on-it") {
    response = await adminFixStampOnItController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-its-over-musicas") {
    response = await adminFixItsOverMusicasController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-prefixo-e-titulo-chart") {
    response = await adminFixPrefixoETituloChartController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-capa-stamp-on-it") {
    response = await adminFixCapaStampOnItController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-varredura-chart-capas") {
    response = await adminDiagVarreduraChartCapasController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-varredura-chart-capas") {
    response = await adminFixVarreduraChartCapasController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-colisao-emp663") {
    response = await adminFixColisaoEmp663Controller();
  } else if (url.pathname === "/api/empire-play/admin/fix-follia-d1-sync") {
    response = await adminFixFolliaD1SyncController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-registro-chris-nostalgic-traveller") {
    response = await adminFixRegistroChrisController(request);
  } else if (url.pathname === "/api/empire-play/admin/fix-registro-chris-follia") {
    response = await adminFixRegistroChrisFolliaController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-comentarios-chris") {
    response = await adminDiagComentariosChrisController();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-orfaos-hoje") {
    response = await adminDiagOrfaosHojeController(request);
  } else if (url.pathname === "/api/empire-play/admin/migrar-catalogo-d1") {
    response = await adminMigrarCatalogoD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-ids-duplicados-d1") {
    response = await adminDiagIdsDuplicadosD1Controller();
  } else if (url.pathname === "/api/empire-play/admin/diagnostico-musica-d1") {
    response = await adminDiagMusicaD1PorCodigoController(request);
  } else if (url.pathname === "/api/social/admin/fix-posts-shift3") {
    response = await adminFixSocialPostsShift3Controller();
  } else if (url.pathname === "/api/market/produtos") {
    response = await getMarketProdutosController(request);
  } else if (url.pathname === "/api/market/regras") {
    response = await getMarketRegrasController();
  } else if (url.pathname === "/api/market/comprar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/market/comprar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await postMarketComprarController(request);
  } else if (url.pathname === "/api/market/leilao") {
    response = await getLeilaoAtualController(request);
  } else if (url.pathname === "/api/market/leilao/lance") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/market/leilao/lance." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await postLeilaoLanceController(request);
  } else if (url.pathname === "/api/market/admin/diagnostico-itens") {
    response = await diagnosticoMarketItensController();
  } else if (url.pathname === "/api/market/admin/diagnostico-usuarios") {
    response = await diagnosticoUsuariosController();
  } else if (url.pathname === "/api/market/admin/fix-aniversario-formato") {
    response = await fixAniversarioFormatoController();
  } else if (url.pathname === "/api/market/banners/ativos") {
    response = await getBannersAtivosController();
  } else if (url.pathname === "/api/market/banners/opcoes") {
    response = await getBannerOpcoesController(request);
  } else if (url.pathname === "/api/market/banners/comprar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/market/banners/comprar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await postComprarBannerController(request);
  } else if (url.pathname === "/api/market/banners/clique") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/market/banners/clique." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await postCliqueBannerController(request);
  } else if (url.pathname === "/api/market/banners/meus") {
    response = await getMeusBannersController(request);
  } else if (url.pathname === "/api/market/banners/deletar") {
    if (request.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Use POST para /api/market/banners/deletar." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }
    response = await postDeletarBannerController(request);
  } else {
    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({ success: false, error: "Método HTTP não suportado. Use GET." }),
        { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } },
      );
    }

    switch (url.pathname) {
      case "/api/user/me":
        response = await getUserMeController(request);
        break;
      case "/api/user/nivel":
        response = await getNivelController(request);
        break;
      case "/api/artistas/meus-nomes":
        response = await getMeusArtistasNomesController(request);
        break;
      case "/api/artistas/disponiveis":
        response = await getArtistasDisponiveisController();
        break;
      case "/api/artistas/infos":
        response = await getArtistInfoController(request);
        break;
      case "/api/busca":
        // Busca rápida do cabeçalho (2026-11-14) — ver buscaController.ts.
        response = await buscaController(request);
        break;
      case "/api/artistas/listar-todos":
        response = await getAllArtistasController();
        break;
      case "/api/artistas/calcular-fortuna-charts":
        response = await calcularFortunaChartsController();
        break;
      case "/api/tv/programas":
        response = await getProgramasTVController(request);
        break;
      case "/api/gestao/musicas-em-chart":
        response = await getMusicasEmChartController();
        break;
      case "/api/gestao/albuns-em-chart":
        response = await getAlbunsEmChartController();
        break;
      case "/api/gestao/faixas-sem-album":
        response = await getFaixasSemAlbumController(request);
        break;
      case "/api/gestao/faixas-pendentes":
        response = await getFaixasPendentesController(request);
        break;
      case "/api/gestao/meus-albuns":
        response = await getMeusAlbunsController();
        break;
      case "/api/gestao/album-faixas":
        response = await getAlbumFaixasController(request);
        break;
      case "/api/top-playlists":
        response = await getTopPlaylistsController();
        break;
      case "/api/lancamentos":
        response = await getLancamentosController(request);
        break;
      case "/api/musicas":
        response = await getCatalogKindController("musicas", request);
        break;
      case "/api/music-videos":
        response = await getCatalogKindController("music-videos", request);
        break;
      case "/api/videos":
        response = await getCatalogKindController("videos", request);
        break;
      case "/api/albuns":
        response = await getCatalogKindController("albuns", request);
        break;
      default:
        return null;
    }
  }

  // Attach CORS headers
  const headers = new Headers(response.headers);
  Object.entries(CORS_HEADERS).forEach(([key, val]) => {
    headers.set(key, val);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
